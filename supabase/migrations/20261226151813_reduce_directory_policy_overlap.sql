-- Avoid overlapping permissive SELECT policies while preserving admin access.
DROP POLICY IF EXISTS "daily polls admin manage" ON public.daily_polls;
DROP POLICY IF EXISTS "daily polls public active read" ON public.daily_polls;
CREATE POLICY "daily polls public active read" ON public.daily_polls
  FOR SELECT TO anon
  USING (status = 'active' AND starts_at <= now() AND ends_at > now());
CREATE POLICY "daily polls signed-in read" ON public.daily_polls
  FOR SELECT TO authenticated
  USING (
    (status = 'active' AND starts_at <= now() AND ends_at > now())
    OR (SELECT private.is_admin())
  );
CREATE POLICY "daily polls admin insert" ON public.daily_polls
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_admin()));
CREATE POLICY "daily polls admin update" ON public.daily_polls
  FOR UPDATE TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));
CREATE POLICY "daily polls admin delete" ON public.daily_polls
  FOR DELETE TO authenticated
  USING ((SELECT private.is_admin()));

-- The authenticated read policy already grants admins access to every alias row.
DROP POLICY IF EXISTS "search aliases admin manage" ON public.search_aliases;
CREATE POLICY "search aliases admin insert" ON public.search_aliases
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT private.is_admin()));
CREATE POLICY "search aliases admin update" ON public.search_aliases
  FOR UPDATE TO authenticated
  USING ((SELECT private.is_admin()))
  WITH CHECK ((SELECT private.is_admin()));
CREATE POLICY "search aliases admin delete" ON public.search_aliases
  FOR DELETE TO authenticated
  USING ((SELECT private.is_admin()));

CREATE INDEX IF NOT EXISTS search_aliases_reviewed_by_idx
  ON public.search_aliases (reviewed_by);
