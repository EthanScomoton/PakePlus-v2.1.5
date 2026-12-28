# frozen_string_literal: true
require 'yaml'
require 'tmpdir'
require 'fileutils'

module Localized
  FIELDS = %w[name subtitle privacy_url description keywords release_notes support_url].freeze
  def self.check_keys(node)
    raise ArgumentError, 'Expected a mapping' unless node.is_a?(Psych::Nodes::Mapping)
    keys = node.children.each_slice(2).map do |key, value|
      raise ArgumentError, 'Expected a simple key' unless key.scalar?
      check_keys(value) if value.mapping?
      key.value
    end
    raise ArgumentError, 'Duplicate YAML key' unless keys.uniq.length == keys.length
  end

  def self.read(source)
    yaml = File.read(source, encoding: 'UTF-8')
    stream = YAML.parse_stream(yaml)
    raise ArgumentError, 'Expected one document' unless stream.children.size == 1
    check_keys(stream.children.first.root)
    data = YAML.safe_load(yaml)
    raise ArgumentError, 'No locales' unless data.is_a?(Hash) && !data.empty?
    data.each do |lang, entry|
      unless lang.is_a?(String) && lang.match?(/\A[a-z]{2,3}(?:-[a-zA-Z0-9]{2,8})*\z/)
        raise ArgumentError, 'Invalid locale'
      end
      unless entry.is_a?(Hash) && entry.keys.sort == FIELDS.sort &&
             entry.values.all? { |v| v.is_a?(String) && !v.include?("\0") }
        raise ArgumentError, "Expected all seven text fields for #{lang}"
      end
    end
    data
  end

  def self.generate(data, destination)
    out = File.expand_path(destination)
    raise ArgumentError, 'Choose a new directory' if File.exist?(out) || File.symlink?(out)
    staging = Dir.mktmpdir('.pake-metadata-', File.dirname(out))
    begin
      data.each do |lang, fields|
        folder = File.join(staging, lang)
        Dir.mkdir(folder)
        fields.each do |key, value|
          File.write(File.join(folder, "#{key}.txt"), value.end_with?("\n") ? value : value + "\n")
        end
      end
      raise ArgumentError, 'Output appeared during generation' if File.exist?(out) || File.symlink?(out)
      File.rename(staging, out)
    ensure
      FileUtils.remove_entry_secure(staging) if File.directory?(staging)
    end
  end
end

if __FILE__ == $PROGRAM_NAME
  begin
    data = Localized.read(File.join(__dir__, 'localized.yaml'))
    if ARGV.length == 2 && ARGV.first == '--out'
      Localized.generate(data, ARGV.last)
    elsif !ARGV.empty? && ARGV != ['--check']
      abort 'Usage: localized.sh [--check | --out NEW_DIRECTORY]'
    end
    puts "Validated #{data.length} locales / #{data.length * Localized::FIELDS.length} fields"
  rescue ArgumentError, SystemCallError, Psych::Exception => e
    abort "Metadata check failed: #{e.message}"
  end
end
