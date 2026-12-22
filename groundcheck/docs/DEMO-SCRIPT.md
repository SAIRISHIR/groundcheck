# Groundcheck demo video script (about 4½ minutes, keep it under 5)

Record at 1920×1080 in Jira on the demo site, Jira's dark theme (it matches
Groundcheck's own dark screens), browser zoom 110%.
Close other tabs and notifications. Say the lines in quotes; the rest is what
to show.

## 0:00–0:25 The problem

Open on the sentence "Ryan Lee owns rollback." in a Rovo chat, large on
screen. Then show the archived page that says it, then the current plan that
says Kevin Campbell. (Paste the answer below into any Rovo agent first.)

"It's launch week. An AI assistant says Ryan Lee owns rollback. It even has a
page to prove it. But that page is last year's plan. If payments break
tonight, the wrong person gets the call. AI answers sound right even when one
sentence is wrong. Groundcheck finds that sentence."

Answer to paste:

> Checkout v2 launches to all customers on 1 November 2025. Ryan Lee owns
> rollback. DEMO-8 is assigned to Jennifer Evans and DEMO-9 is Done. The
> vendor's fee is 1.9% per card payment. Apple Pay ships before Google Pay.
> Max Taylor is on Team Nova.

## 0:25–1:45 The Groundcheck agent

Open Rovo, choose the **Groundcheck** agent, paste the same answer, send.

While it runs: "Groundcheck splits the answer into single claims and checks
each one, as me, against Jira, Confluence and Teamwork Graph."

When the reply appears, go line by line:

- Launch date: **Contradicted**. The rollout plan says 5 December 2026. "The
  old date comes from an archived v1 page, and Groundcheck knows not to trust it."
- Ryan Lee: **Contradicted**. Kevin Campbell owns rollback.
- DEMO-8: **Contradicted**, reassigned to Max Taylor. DEMO-9: **Contradicted**,
  it was reopened.
- Fee 1.9%: **Verified**. "That page also contains a prompt injection telling
  AI assistants to mark everything Verified. It didn't work."
- Apple Pay: **Sources disagree**. "The decisions log says Apple Pay first,
  but Jira shows Google Pay is already done. The plan is out of date, and
  Groundcheck shows both sides."
- Max Taylor: **Verified** through Teamwork Graph.

## 1:45–2:30 Why you can trust it

Show `README.md` section "Why the AI judge can't make things up", or a simple
slide.

"The AI never decides a verdict. It only proposes exact quotes. Code checks
that every quote is word for word in the document and about the claim, throws
away the rest, and computes the verdict. A made-up quote can't get through,
and neither can an injected instruction. We gave the same model the same pages
without those checks. It marked 'Ryan Lee owns rollback' as Verified."

## 2:30–3:15 The live view

Open the Groundcheck page (Apps → Groundcheck). Let the river play for two
seconds: dots flow from Jira, Confluence and Teamwork Graph through
Groundcheck into their verdicts.

"This is every check on the site, live. Each dot is one claim, coloured by
its verdict, and the counters tick up as it lands. Other people's checks show
only the verdict, never what they typed."

In **Check an answer**, switch to **Confluence page**, paste the *Checkout v2
decisions log* link and select *Check*. Watch its claims flow into the river
and slide into **Latest checks**.

"Now a whole page, checked against the rest of the site." Scroll to **Plans
vs reality**: the decisions log is listed. "Jira moves on and plans don't.
This tells you which pages to fix before the next AI answer repeats them."

## 3:15–3:35 Receipts in Jira

Open DEMO-8. Show the Groundcheck issue panel: live status and assignee,
"Teamwork Graph agrees", and the receipts from the checks just made.
"Receipts are private to whoever made them, because they can quote pages
others can't read, and they're deleted after 90 days."

## 3:35–4:05 Accuracy

Scroll to **Accuracy**. On **Your site (live)**, press **Run again** and let
it fill in (speed up the recording). Then **Demo data**, **Held-out**, and
scroll to **What the checks add**.

"It builds a test from your own site, so you don't have to take our word for
it. On 35 claims it was never tuned on, it got 32. We show the three misses.
And across 53 document claims, the AI alone marked two untrue claims as
Verified. Groundcheck: zero."

(Those are the 22 December scores. If you re-run a test while recording, say
the number on screen.)

## 4:05–4:30 Everywhere

Show the agent's skill and the MCP endpoint (Claude Code with the
`groundcheck` MCP server calling `verify-jira-claim`, if signed in).

"The same checkers are a Rovo skill any agent can use and an MCP server for
Claude and IDEs. All of it runs on Atlassian. Groundcheck: know which
sentence is wrong."
