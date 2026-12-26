drop trigger kinojo_bgm_art_changed on private.kinojo_home_bgm_covers;
drop trigger kinojo_bgm_track_removed on private.kinojo_home_bgm;
drop trigger kinojo_bgm_track_changed on private.kinojo_home_bgm;
drop trigger kinojo_bgm_metadata_changed on private.kinojo_bgm_library;
drop function private.kinojo_notify_bgm();
drop policy kinojo_bgm_receive on realtime.messages;
