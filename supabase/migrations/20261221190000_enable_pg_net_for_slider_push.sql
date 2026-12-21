-- Required by public.dispatch_home_slider_push(), which calls net.http_post().
-- Keep pg_net installed so saving home slider settings does not fail.
create extension if not exists pg_net;
