---
layout: post
title: "Gmail Real-Time Cybersecurity Scanner: How It Works"
date: 2026-10-22 13:00:00 +0200
categories: security gmail
excerpt: "My open source Gmail phishing scanner: one detection engine, three ways to use it, a plain scoring model that shows its reasons, and a Claude skill on top."
---

Most phishing tools give you a verdict and nothing else. "Dangerous" is not very useful when you want to know *why*, and it is even less useful when the tool is wrong. So when I started building the project, I wanted the answer to show the evidence, not just a colour.

This post covers what the project is, how a message gets scored, what it checks, and just as important, what it does not do.

### One engine, three surfaces

The scanner looks at the email you have open and shows a score with the findings behind it. You can use it in three ways:

* **Gmail add-on** built on Google Apps Script, shown as a card next to your message.
* **Chrome extension** (Manifest V3) that works on the Gmail page.
* **CLI and MCP server** so an AI assistant or a terminal can scan messages too.

All three run the same detection code. It lives in one file, `core/scanner-core.js`, and a small sync script copies it into the Apps Script file, the extension and the CLI. Apps Script cannot import files, so copy-and-sync was the simplest way to avoid three engines slowly drifting apart. A test fails if the copies ever differ.

### The pipeline I started with

This is the pipeline from the first design of the project. I still like how it is structured: an email comes in, gets split into parts, each part goes through its own checks, and everything meets in one scoring step that decides what to do.

<div class="my-8 p-4 rounded-xl bg-darker border border-primary/20 overflow-x-auto" markdown="0">
<pre class="mermaid">
graph TD
    A[Incoming Email] --> B{Extraction}
    B --> C[MIME Parsing]
    B --> D[OCR / QR Detection]
    C --> E[Recursive URI Unshortening]
    C --> F[Header Relay Auditing]
    C --> G[Linguistic Drift Analysis]
    D --> E
    E --> H[Multi-Stage Reputation Check]
    F --> I[Weighted Scoring Engine]
    G --> I
    H --> I
    I --> J{Mitigation}
    J --> K[Neutralize / Spam]
    J --> L[Quarantine / Review]
    J --> M[Sanitized Preview]
</pre>
<noscript><p>Diagram: incoming email, extraction, MIME parsing and OCR/QR detection, then URL unshortening, header relay auditing and linguistic analysis, then a reputation check, a weighted scoring engine and finally a mitigation step.</p></noscript>
</div>
<script type="module">
    const diagram = document.querySelector('.mermaid');
    try {
        const { default: mermaid } = await import('https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.esm.min.mjs');
        const render = async () => {
            mermaid.initialize({
                startOnLoad: false,
                theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'default',
                securityLevel: 'strict'
            });
            await mermaid.run({ nodes: diagram ? [diagram] : [] });
        };
        await render();
        new MutationObserver(() => { render().catch(() => {}); })
            .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    } catch (error) {
        if (diagram) {
            diagram.textContent = 'Diagram could not be loaded. The pipeline is: Incoming Email → Extraction → MIME parsing / OCR-QR / checks → Weighted Scoring Engine → Mitigation.';
            diagram.setAttribute('role', 'img');
            diagram.setAttribute('aria-label', 'Scanner pipeline diagram unavailable; a text fallback is shown.');
        }
        console.error('Could not load Mermaid:', error);
    }
</script>

That diagram is the design, not a promise that every box ships today. Here is how it maps to the current code:

* **Shipping:** MIME parsing, link checks, header checks and the weighted scoring engine.
* **Lighter than the picture:** a passive scan only expands known URL shorteners, and the Chrome extension cannot follow redirects at all. "Header relay auditing" today means reading the authentication results and comparing Reply-To and Return-Path. The only Received-header check is whether the message travelled over TLS.
* **Simple rules, not a language model:** "linguistic drift" is a list of pressure phrases plus patterns that look like prompt injection.
* **Needs your keys:** the reputation check uses Safe Browsing, domain age and, optionally, VirusTotal.
* **Not there yet:** OCR and QR detection. An early branch started on it, but the current engine does not decode QR codes. There is also no sanitized preview, and quarantine only exists in the CLI, behind an explicit write permission.

### How a message gets scored

The model is deliberately boring. Every message starts at 100. Each distinct finding subtracts a weight based on its severity:

* critical: 70
* high: 40
* medium: 18
* low: 6

The result is red if there is any critical finding or the score drops under 40. It is yellow if there is a high finding or the score is under 80. Otherwise it is green. A green result means "no threats detected by these rules", not "this email is definitely safe".

Here is a made-up example that I ran through the engine: an email with the display name "PayPal Support", sent from a lookalike domain, with a Reply-To pointing at a free-mail address, failing SPF/DKIM/DMARC, and an attachment named `invoice.pdf.exe`. That is enough to turn it red, with separate findings explaining each reason.

### What it checks

Without listing every rule, the checks fall into five groups:

* **Authentication:** it reads the SPF, DKIM, DMARC and ARC results that the receiving server already put in the headers. It does not do its own DNS lookups.
* **Sender:** Reply-To and Return-Path mismatches, a well-known brand in the display name sent from the wrong domain, first-time senders, and very new sender domains.
* **Links:** text that does not match the destination, hidden links, lookalike and punycode domains, typosquats, raw IP addresses, URL shorteners, long redirect chains and, if you add a key, Google Safe Browsing.
* **Content:** pressure language in English and Dutch, callback phishing (a phone number plus a lure, no link) and hidden text. It also looks for prompt injection aimed at AI assistants, because a message may end up in an AI workflow.
* **Attachments:** dangerous extensions, double extensions like `invoice.pdf.exe`, macro files, encrypted archives, risky PDF markers, files whose real type does not match their name and, optionally, VirusTotal reputation.

It is all rule-based. There is no machine learning in the detection, and I think that is a feature: you can read the rules and understand every verdict.

### Privacy and permissions

There is no server run by me. The scanner reads mail through the Gmail API with your own login. The add-on asks for `gmail.modify` and has no permission to send mail or delete it permanently. The extension uses Gmail DOM access and the CLI reads `.eml` or exported messages instead.

Some data does leave your machine when you turn on the optional lookups: link URLs go to Safe Browsing, domain names go to a public RDAP service to find the domain age, and file hashes go to VirusTotal. The base scan is offline.

### Testing and bugs

The project has 53 automated tests that run offline: 28 for the core engine, 10 for the add-on, 7 for the extension and 8 for the CLI. I also wrote down six high-severity bugs I found and fixed along the way, including header handling and the distinction between an actual attachment and a MIME part that is only inline.

### The Claude skill

I also turned the scanner into a Claude skill. You can ask Claude things like "is this email legit?" and it checks the sender, headers, links and attachments, then answers in a fixed format: verdict, findings and uncertainty.

The skill is a companion to the repo, not a copy of it. It bundles an offline Python scanner and a TypeScript server for use in Claude Code, so its verdicts can differ a little from the add-on. Keeping the core code and skill logic separate has made it easier to test both paths.

### What it does not do

I would rather be clear about the gaps than oversell it:

* No QR code (quishing) detection.
* No machine learning, and no scoring of how well it would catch a brand new attack style.
* It does not look at inbox forwarding rules or filters.
* The brand list is small, and typosquat detection only catches domains within a couple of character edits.
* It is a triage aid for one open message. It labels and moves mail but it does not block anything.

### Try it

The code, setup notes and docs are on [GitHub](https://github.com/FaiGiJoon/Gmail-Real-Time-Cybersecurity-Scanner). If you find a false positive or a phishing trick it misses, open an issue. That feedback matters more than an impressive demo.
