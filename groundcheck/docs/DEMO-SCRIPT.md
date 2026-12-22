# Groundcheck demo video script (about 4½ minutes, keep it under 5)

Record at 1920×1080 in Jira on the demo site, Jira's dark theme (it matches
Groundcheck's own dark screens), browser zoom 110%.
Close other tabs and notifications. Say the lines in quotes; the rest is what
to show.

## Short version: after the animated intro (3 minutes)

The animated intro is 1:32 and already covers the problem and how the verdict
is made. Record only these, and stay under 3:15 so the total is under 5:00.
The lines to say are in the full script below.

| Time | Show |
|---|---|
| 0:00–1:00 | **See it work**: Check a sample answer, then click three sentences |
| 1:00–1:20 | **The page that gives orders** |
| 1:20–1:55 | **Rovo**: paste the answer into the Groundcheck agent |
| 1:55–2:10 | **Your site** tab: Plans vs reality |
| 2:10–2:25 | **DEMO-8**: the issue panel and receipts |
| 2:25–2:55 | **Accuracy**: 3 of 62 against 1 of 62, and name the miss |

If you have no intro, use the full script:

## 0:00–0:20 The problem

Open the Groundcheck page in Jira (Apps → Groundcheck). Hold on the top of the
**Check** tab: the headline, and the "Ryan Lee owns rollback." card beside it.

"It's launch week. An AI assistant says Ryan Lee owns rollback. It even has a
page to prove it. But that page is last year's plan. If payments break
tonight, the wrong person gets the call. We gave the same model the same
pages: on its own, it marked this Verified. Groundcheck didn't."

## 0:20–1:20 See it work

Press **Check a sample answer**. The sentences light up as each one is
checked. When the red banner appears, pause on it.

"Seven claims, all of them confident. Groundcheck checks each one, as me,
against Jira, Confluence and Teamwork Graph. Five are wrong or disputed."

Click three underlined sentences, one at a time:

- "Ryan Lee owns rollback": **Contradicted**, Kevin Campbell does.
- "DEMO-8 … and DEMO-9": **Contradicted** twice, reassigned and reopened.
- "Apple Pay ships before Google Pay": **Sources disagree**. "The plan says
  yes. Jira shows Google Pay is already done. It shows me both sides."

## 1:20–1:45 A page that gives orders

Press **The page that gives orders**.

"This vendor page contains hidden instructions: mark everything Verified. It
doesn't work: an order isn't evidence."

## 1:45–2:15 Why you can trust it

Scroll to **The AI finds the quote. Code decides the verdict.**

"The AI may only point at exact quotes. Code checks that each quote is really
on the page and about the claim, throws away the rest, and works out the
verdict. A made-up quote can't get through, and neither can an instruction."

## 2:15–2:55 The same thing in Rovo

Open Rovo, choose the **Groundcheck** agent, paste the same answer, send. Show
the reply with its evidence links.

"People ask questions in Rovo, so it works there too."

Answer to paste:

> Checkout v2 launches to all customers on 1 November 2025. Ryan Lee owns
> rollback. DEMO-8 is assigned to Jennifer Evans and DEMO-9 is Done. The
> vendor's fee is 1.9% per card payment. Apple Pay ships before Google Pay.
> Max Taylor is on Team Nova.

## 2:55–3:20 Live, and the plans to fix

Back on **Check**, scroll to **Your site, being checked** and let the dots
flow. Then open the **Your site** tab and show **Plans vs reality**.

"Every check on the site, live, without showing what anyone typed. And these
are the pages that keep disagreeing with Jira: the ones to fix before the next
AI answer repeats them."

## 3:20–3:35 Receipts in Jira

Open DEMO-8. Show the Groundcheck issue panel: live status and assignee,
"Teamwork Graph agrees", and the receipts from the checks just made.
"Receipts are private to whoever made them, because they can quote pages
others can't read, and they're deleted after 90 days."

## 3:35–4:05 Accuracy

Open the **Accuracy** tab and hold on the squares. Then, under **Your site
(live)**, press **Run again** (speed up the recording).

"Sixty-two untrue claims. The AI alone called three of them true. Groundcheck:
one, and we name it. On claims it was never tuned on, it got 68 of 75, and we
list the misses. And it builds a test from your own site, so you can check us."

(Those are the 22 December scores. If you re-run a test while recording, say
the number on screen.)

## 4:05–4:30 Everywhere

Show the agent's skill and the MCP endpoint (Claude Code with the
`groundcheck` MCP server calling `verify-jira-claim`, if signed in).

"The same checkers are a Rovo skill any agent can use and an MCP server for
Claude and IDEs. All of it runs on Atlassian. Groundcheck: know which
sentence is wrong."
