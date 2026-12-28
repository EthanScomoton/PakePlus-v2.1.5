# frozen_string_literal: true
require_relative '../fastlane/ios/localized'

def must_reject
  begin
    yield
  rescue ArgumentError, Psych::Exception
    return
  end
  raise 'Invalid input accepted'
end

source = File.expand_path('../fastlane/ios/localized.yaml', __dir__)
data = Localized.read(source)
raise unless data.size == 9
Dir.mktmpdir do |folder|
  output = File.join(folder, 'new directory')
  Localized.generate(data, output)
  raise unless Dir.glob(File.join(output, '*', '*.txt')).length == 63
  data.each do |lang, fields|
    fields.each do |field, text|
      actual = File.read(File.join(output, lang, "#{field}.txt"))
      raise unless actual == (text.end_with?("\n") ? text : text + "\n")
    end
  end
  keep = File.join(output, 'unchanged')
  File.write(keep, 'mine')
  must_reject { Localized.generate(data, output) }
  raise unless File.read(keep) == 'mine'
  fixture = File.join(folder, 'bad.yml')
  yaml = File.read(source)
  [yaml + yaml, '{}', yaml.sub('en-US:', '../outside:'), yaml.sub('name:', 'bad:'),
   yaml.sub('name:', "name: one\n  name:"), yaml + "\n---\ninvalid\n"].each do |bad|
    File.write(fixture, bad)
    must_reject { Localized.read(fixture) }
  end
  raise unless Dir.children(folder).sort == ['bad.yml', 'new directory']
end
puts '9 locales / 63 field roundtrips and invalid metadata checks passed'
