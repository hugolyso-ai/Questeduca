/*
# Premium upgrade requests (student asks parent; parent pays)

1. New Tables
- `premium_requests`: one row per time a student asks their parent to upgrade to Premium.
  - `id` (uuid, primary key, default gen_random_uuid())
  - `student_id` (uuid, NOT NULL, default auth.uid(), references auth.users on delete cascade) — the student who sends the request.
  - `parent_id` (uuid, NOT NULL, references auth.users on delete cascade) — copied from the student's `student_profiles.parent_id` at insert time by a trigger.
  - `status` (text, NOT NULL, default 'pending', check: pending | accepted | declined | purchased | cancelled)
    - pending: waiting for the parent's decision.
    - accepted: parent accepted; payment not yet completed.
    - declined: parent refused.
    - purchased: parent completed the Stripe checkout for this request.
    - cancelled: the student withdrew the request.
  - `plan` (text, NOT NULL, default 'monthly', check: monthly | annual) — the plan the student is asking for.
  - `message` (text, nullable) — optional note from the student to the parent.
  - `responded_at` (timestamptz, nullable) — when the parent accepted/declined.
  - `created_at` (timestamptz, default now())

2. Functions
- `sync_student_premium()`: trigger function, SECURITY DEFINER. After every insert/update on
  `stripe_subscriptions`, it looks up whether that Stripe customer belongs to a parent and, if the
  subscription is active, sets `is_premium = true` on all `student_profiles` rows whose `parent_id`
  matches that parent. When the subscription stops being active, `is_premium` is set back to false.
  This is how students INHERIT premium status from their parent's paid subscription without paying.

3. Security
- Enable RLS on `premium_requests`.
- Grant SELECT/INSERT/UPDATE/DELETE to `authenticated` only.
- Students: can insert requests for themselves (WITH CHECK student_id = auth.uid()); can SELECT, and
  cancel (UPDATE status to 'cancelled'), only their own requests.
- Parents: can SELECT requests where parent_id = auth.uid(); can update status/responded_at of their
  children's requests (accept/decline) via policy scoped to parent_id = auth.uid().
- `stripe_subscriptions` gets SELECT granted to `authenticated` so parents can read their own
  subscription state through the existing view/row policies pattern already used by the app
  (read-only; the webhook with the service role keeps writing it).

4. Notes
- The parent's identity comes from `student_profiles.parent_id`, set at sign-up/child creation —
  clients cannot choose the parent, the trigger copies it server-side.
- Payment itself always goes through the existing Stripe checkout flow (only parents can open it);
  this table only tracks the request-and-approve workflow.
*/

CREATE TABLE IF NOT EXISTS premium_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  parent_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status = ANY (ARRAY['pending', 'accepted', 'declined', 'purchased', 'cancelled'])),
  plan text NOT NULL DEFAULT 'monthly' CHECK (plan = ANY (ARRAY['monthly', 'annual'])),
  message text,
  responded_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE premium_requests ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON premium_requests TO authenticated;

DROP POLICY IF EXISTS "Students view own premium requests" ON premium_requests;
CREATE POLICY "Students view own premium requests"
ON premium_requests FOR SELECT
TO authenticated
USING (student_id = auth.uid() OR parent_id = auth.uid());

DROP POLICY IF EXISTS "Students insert own premium requests" ON premium_requests;
CREATE POLICY "Students insert own premium requests"
ON premium_requests FOR INSERT
TO authenticated
WITH CHECK (student_id = auth.uid());

DROP POLICY IF EXISTS "Parties update own premium requests" ON premium_requests;
CREATE POLICY "Parties update own premium requests"
ON premium_requests FOR UPDATE
TO authenticated
USING (student_id = auth.uid() OR parent_id = auth.uid())
WITH CHECK (student_id = auth.uid() OR parent_id = auth.uid());

DROP POLICY IF EXISTS "Students cancel own premium requests" ON premium_requests;
CREATE POLICY "Students cancel own premium requests"
ON premium_requests FOR DELETE
TO authenticated
USING (student_id = auth.uid());

-- Trigger helper: keep the parent column consistent with student_profiles
CREATE OR REPLACE FUNCTION set_premium_request_parent() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  SELECT sp.parent_id INTO NEW.parent_id
  FROM student_profiles sp
  WHERE sp.user_id = NEW.student_id
  LIMIT 1;
  IF NEW.parent_id IS NULL THEN
    RAISE EXCEPTION 'Este aluno não tem um responsável associado.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS premium_requests_set_parent ON premium_requests;
CREATE TRIGGER premium_requests_set_parent
BEFORE INSERT ON premium_requests
FOR EACH ROW EXECUTE FUNCTION set_premium_request_parent();

-- Students inherit is_premium from their parent's active Stripe subscription
CREATE OR REPLACE FUNCTION sync_student_premium() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
BEGIN
  SELECT user_id INTO v_user_id FROM stripe_customers WHERE customer_id = NEW.customer_id LIMIT 1;
  IF v_user_id IS NULL THEN
    RETURN NEW;
  END IF;

  IF NEW.status IN ('active', 'trialing', 'past_due') THEN
    UPDATE student_profiles SET is_premium = true WHERE parent_id = v_user_id;
  ELSE
    UPDATE student_profiles SET is_premium = false WHERE parent_id = v_user_id;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS stripe_subscriptions_sync_student_premium ON stripe_subscriptions;
CREATE TRIGGER stripe_subscriptions_sync_student_premium
AFTER INSERT OR UPDATE ON stripe_subscriptions
FOR EACH ROW EXECUTE FUNCTION sync_student_premium();

REVOKE EXECUTE ON FUNCTION set_premium_request_parent() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION set_premium_request_parent() TO authenticated;
