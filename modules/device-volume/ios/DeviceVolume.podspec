Pod::Spec.new do |s|
  s.name           = 'DeviceVolume'
  s.version        = '1.0.0'
  s.summary        = 'Reads the device output volume for SLAY CITY listening tasks.'
  s.description    = 'Reads the device output volume for SLAY CITY listening tasks.'
  s.license        = 'UNLICENSED'
  s.author         = 'SLAY CITY'
  s.homepage       = 'https://github.com/rubanwd/slay-city-native'
  s.platforms      = {
    :ios => '16.4'
  }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/rubanwd/slay-city-native.git' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.source_files = "**/*.{h,m,swift}"
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
