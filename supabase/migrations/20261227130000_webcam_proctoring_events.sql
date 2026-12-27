-- Add metadata-only webcam proctoring events. No video or image data is stored.
alter table public.proctor_events
  drop constraint if exists proctor_events_event_type_check;

alter table public.proctor_events
  add constraint proctor_events_event_type_check check (event_type in (
    'tab_hidden','window_blur','fullscreen_exit','copy_blocked','paste_blocked',
    'cut_blocked','context_menu_blocked','shortcut_blocked','network_offline','network_online',
    'webcam_face_missing','webcam_multiple_faces','webcam_camera_interrupted','webcam_camera_started','webcam_phone_detected'
  ));
