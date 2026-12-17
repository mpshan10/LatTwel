-- Revoke unnecessary EXECUTE grants from trigger functions and anon role
revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.her_open_application() from public, anon, authenticated;
revoke all on function public.her_check_submission() from public, anon, authenticated;

revoke all on function public.current_user_role() from public, anon;
grant execute on function public.current_user_role() to authenticated;

revoke all on function public.her_can_read_upload(text, text) from public, anon;
grant execute on function public.her_can_read_upload(text, text) to authenticated;
