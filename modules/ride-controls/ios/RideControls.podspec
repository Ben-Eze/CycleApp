Pod::Spec.new do |s|
  s.name           = 'RideControls'
  s.version        = '1.0.0'
  s.summary        = 'Headphone remote buttons and AirPods head motion for CycleApp'
  s.description    = 'Receives play/pause presses from headphones while a ride is recording, and streams AirPods motion for the safety monitor.'
  s.author         = 'CycleApp'
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = { :ios => '16.4' }
  s.source         = { git: '' }
  s.static_framework = true
  s.swift_version  = '5.9'

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = '**/*.{h,m,mm,swift}'
end
