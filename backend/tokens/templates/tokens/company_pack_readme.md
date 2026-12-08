{% load company_pack_text %}{% autoescape off %}# Company pack: {{ company.name|md }} (ACN {{ company.acn|md }})

## 1. What this is

This archive holds the records Ledova kept for {{ company.name|md }} as at {{ as_at }} (UTC). It was produced on the written instruction or compelling document referenced as "{{ instruction|md }}", for {{ recipient|md }}.

The stored registers describe Ledova's recorded ownership. Imported records copy the company's supplied register. The company's legal register, complete historical records and lawful access arrangements remain with the company. This archive does not establish legal ownership.

The historical class field `authorised_shares` records the configured quantity limit. Classes created through the share-class form use a company-entered limit. Mirror setup uses the supported integer ceiling as an internal quantity guard. These limits are neither the issued share count nor evidence of a legal capital mandate. Read the recorded issued supply and holdings for the copied ownership.

The pack carries the company, its share classes, each class's register of members with the history of entries behind it, the authority behind those entries, the company's decision records and recorded facts with the appointments behind them, and the copies Ledova kept of the evidence its records relied on. It does not carry members' account email addresses or retained financial-profile details: those are separate account records, not register particulars. Platform account numbers appear in these retained audit fields, and can include members': `company_mandates.json` gives the number of each person who prepared or recorded one of its records, made one of its decisions, or held an appointment one relied on; the `preimage` of each register entry includes the number of the account that recorded it; and `class_details_history.json` (`recorded_by_id`), `class_rights.json` (`recorded_by_id`) and `member_documents.json` (`recorded_by` under `links`) give the number of the account that recorded each class-details change, rights summary or member document. Nor does it carry Ledova's own records of who took copies of the register.

## 2. How to read it

| File | What it holds |
| --- | --- |
| `README.md` | This document |
| `manifest.json` | The format name and version, the company, the as-at time, the instruction and recipient, each share class's register sequence and head hash, and every other file's path, size in bytes and SHA-256 |
| `company.json` | The company as Ledova holds it and the name of the account that instructs for it |
| `particulars_changes.json` | Each change to a member's name and residential address, made by the company or by a linked member in their Ledova profile: the member, the new particulars and the ones they replaced, the date the company's register records them, any reason, and for an earlier change its supporting document and each decision |
| `company_mandates.json` | The company's decision records (imports, corrections, particulars changes, grants, transfers and allotments), each with who prepared it, each decision and who made it, its terms, the files it relied on and what it produced; the employee awards, vesting, entitlement endings, vesting reversals, external agreements and contributions the company recorded, with who recorded each; and the appointments these records relied on. Preparers, deciders, recorders and appointees are named with their platform account numbers |
| `documents/evidence/<record kind>/<record id>` | The copy Ledova kept of the document a record relied on, as it was when the record was submitted, grouped by record kind and named by the record's id with the extension of its media type. A record's other sources (an import's ASIC extract, a grant's terms and acceptance, a transfer's instrument) are under `documents/evidence/<record kind>-<source>/` |
| `classes/<class id>/class.json` | One share class: its terms, configured share limit and register head |
| `classes/<class id>/class_details_history.json` | Each name, code or type change with its exact before/after details, representative, appointment and recording time; retained after the class leaves active use |
| `classes/<class id>/class_rights.json` | Every company-supplied rights summary, retained class-document snapshot and historical plain document reference in revision order, with its actor, appointment, request key and recording time; these descriptions do not establish or verify legal rights |
| `class_documents.json` | Each retained class document's company, class, rights revision, original filename, media type, size, SHA-256 and stored path |
| `documents/evidence/class-rights/<evidence id>.<extension>` | The company-supplied class documents, with one copy of each file even when several rights revisions retain it |
| `member_documents.json` | Under `links`, each document the company recorded for a member's holding in a class (a share certificate, shareholder agreement, subscription agreement or other supporting document): the member, the class, the register import it came from (`source_import`) if any, its category, the snapshot recorded of the file, the account number of who recorded it (`recorded_by`), the appointment they acted under and when, and its path in the pack. Under `openings`, despite its name, each document a register import gave for a member, whatever the import's status: the member, the class, the import (`source_import`) and its `status`, its category, the snapshot recorded of the file, and its path |
| `documents/evidence/shareholders/<evidence id>.<extension>` | The bytes of each of those member documents, as uploaded, named by the stored file's id |
| `classes/<class id>/register.csv` | The class's register of members, present once its register has been opened |
| `classes/<class id>/entries.json` | Every entry in the class's register, in order, each with the exact text its hash was computed over |
| `classes/<class id>/authority.json` | The class's register imports and corrections: each one's authority, terms, evidence and decision |
| `classes/<class id>/former_members.json` | The former members in `register.csv`, each with the date until which it must be kept |
| `classes/<class id>/due.json` | Share certificates and notice figures still owed for the register's entries |

The share classes:

| Class id | Symbol | Name | Register entries | Head hash |
| --- | --- | --- | --- | --- |
{% for share_class in classes %}| `{{ share_class.token.pk }}` | {{ share_class.token.symbol|md }} | {{ share_class.token.name|md }} | {{ share_class.sequence }} | `{{ share_class.head_hash }}` |
{% endfor %}
### Checking the files

1. `manifest.json` lists every other file in the archive. Check that each listed file is present, that its size in bytes and its SHA-256 (lowercase hexadecimal) are the ones listed, and that the archive holds no file the manifest does not list.
2. Ledova recorded the SHA-256 of `manifest.json` when it produced this pack. Because the manifest fixes every other file, that one digest identifies the whole pack, even if the files are later zipped again.

### Reading `register.csv`

The file has three sections of different widths, separated by an empty row. Read each by its headers, not by column position.

1. Current members, under a header row that starts with "Member ID": each member's name, residential address, holder type, class, shares held, percentage of issued supply, balance and identity sources, date entered and amount paid. Amount paid is blank where it cannot be established exactly.
2. The supply summary: issued supply and the total held by listed members.
3. Former members, under the heading "Former members (retained under s169(7) of the Corporations Act)" and a header row of their own.

A value that begins with `=`, `+`, `-`, `@`, a tab or a carriage return carries a leading apostrophe, so a spreadsheet does not run it as a formula.

### Checking a register's history

Each entry in `entries.json` carries `preimage`, the exact text Ledova's database computed the entry's hash over. For each share class:

1. For every entry in order, the SHA-256 of its `preimage`, encoded as UTF-8 and written in lowercase hexadecimal, is its `entry_hash`.
2. The `preimage` is a JSON array of twelve values: the text `ledova-register-v1`, then the entry's `uuid`, `register`, `operation_id`, `sequence`, `kind`, `effective_on`, `changes` and `corrects`, then the number of the platform account that recorded it, then its `previous_hash` and `created_at`. Each value except the account number equals the entry's field of that name. The account number is not one of the entry's fields: it is a platform account number, so it may match one that `company_mandates.json` gives for a person.
3. The first entry's `previous_hash` is sixty-four zeros, and every later entry's `previous_hash` is the `entry_hash` of the entry before it. Entries are numbered from 1 without gaps.
4. The number of entries is the class's `sequence` in `manifest.json`, and the last entry's `entry_hash` is its `head_hash`. A class with no entries has sequence 0 and a head of sixty-four zeros.
5. Start every member at zero and add each change's `shares`, in entry order. The members left with a positive total, and their totals, are exactly the current members in `register.csv`, matched by Member ID and Shares held.

### Reading the authority records

Each record in `authority.json` carries its `authority`: `director_resolution`, `court_order`, or `company_records` for a copied-register import. Resolution records name the `approving_director`; records retain the `authority_reference`, `reason` and terms the company gave. Their `status` is `submitted` while a decision is pending, or `applied` or `rejected`, with the decider's name, time and any rejection reason. The company decided its imports and corrections, which list each approval, application or rejection under `decisions`, except a correction a Ledova reviewer decided before corrections were company-run. Where supplied, `evidence` identifies the retained copy by SHA-256, size and `path`. `provided_by` records company-provided (`company`) or earlier staff-verified (`staff_verified`) evidence; an import's `asic` describes its optional extract the same way.

A `company_records` import retains the copied rows, `source_reference` and `source_confirmed`. Its `correction_of` identifies an earlier copied snapshot when one was corrected. Source and ASIC copies are optional; their document and path fields are null when no copy was supplied.

An applied correction names its `entry`: the entry in the class's `entries.json` whose `operation_id` is the record's `uuid`, of kind `correction`. Its `corrects` is that entry's `corrects`.

Each record in `particulars_changes.json` is a change to one member's particulars: the register `member`, the new `name` and `residential_address`, `as_at`, the date the company's register records them, and any `reason` the company gave. `provided_by` is `company` for a change the company made, or `member` for one the member made by editing their Ledova profile while their account was linked to this member; a member's change has no reason and is not in `company_mandates.json`. Ledova verified neither. A change is recorded already `applied`, with when it was made (`reviewed_at`) and, for a change the company made, who made it (`reviewer`); `reviewer` is `null` for a member's change. `previous_particulars` holds the member's particulars it replaced as the register held them, or `null` where none were recorded. An earlier change, prepared with a supporting document and then decided, has no `previous_particulars`: its `evidence` names the copy Ledova kept of that document, and its `status` and `decisions` read as an import's do; one that was never applied is still `submitted` and changed nothing. An applied change's particulars are the member's recorded particulars until an import or change with a later `as_at`, or with the same `as_at` and applied after it, replaces them; while a member's account is linked, their changes come from their profile and the company cannot make one; Ledova removes recorded particulars once the member has held no shares for seven years. The change keeps its own copy of the particulars.

### Reading `company_mandates.json`

Each decision record names its class (`token`) where it has one, who prepared it (`prepared_by`), under which appointment (`preparing_appointment`) and when (`prepared_at`), its `status`, and each decision under `decisions`, with its kind, appointment, decider (`decided_by`), time, digest and reason. `provided_by` is `company`, or `legacy_staff_workflow` for a record prepared without a company appointment. `command` holds the authority and terms it was prepared with, and `result` what it produced, such as its register entry. The imports, corrections and particulars changes here are the records in `authority.json` and `particulars_changes.json`.

Each award, vesting, entitlement ending, vesting reversal, external agreement and contribution is a fact the company recorded: it names who recorded it (`recorded_by_name`), when (`recorded_at`) and under which appointment, with its `data`. An award records an entitlement, not issued shares (`is_entitlement` is true). A contribution is the company's own record of money it received, which Ledova did not verify (`verified_by_ledova` is false). `appointments` lists each appointment these records relied on, with its appointee, capabilities, dates, source and any revocation.

Each entry under a record's `sources` names a file the company provided: the upload (`evidence`) it came from or, for a record made before company documents were removed, the company document (`company_document`), which Ledova no longer holds; its `sha256`, name, media type and size; and `path`, its copy under `documents/evidence/`. `path` is `null` where no file was provided. The platform account numbers of preparers, deciders, recorders and appointees are in `prepared_by_id`, `decided_by_id`, `recorded_by` and `appointee_id`.

### Reading the evidence copies

`documents/evidence/` holds the copy Ledova kept of each document a record relied on: every `path` named in `authority.json`, `particulars_changes.json` or a source in `company_mandates.json`, grouped by record kind and named by the record's id. The class documents under `documents/evidence/class-rights/` and the member documents under `documents/evidence/shareholders/` are named by the stored file's id instead, and listed in `class_documents.json` and `member_documents.json`. Different kinds can use the same id without sharing a file, and a record listed in two files names the same copy in both. Check that the copy's size in bytes and SHA-256 are the ones recorded beside its `path`: Ledova checked them when it produced this pack. The document the copy was taken from may have changed or gone since.

This pack carries {{ copies }} cop{{ copies|pluralize:"y,ies" }} of the documents its records relied on, besides the class and member documents.

## 3. What the evidence proves and does not

| Record | Proves | Does not prove |
| --- | --- | --- |
| A register entry's hash and its link to the previous entry | The entry is unchanged since the database wrote it, and its place in the order | That the entry is right or authorised. The authority is the linked authority record and its document |

Each authority record, and each source in `company_mandates.json` with a `path`, names its evidence by SHA-256 and size, and `documents/evidence/` carries the copy with those digests. That shows the copy is the one Ledova kept when the record was submitted, not that the document is genuine.

## 4. Former members

Each former member must stay on the register for seven years after the date they ceased (s169(7) of the Corporations Act). That obligation passes to whoever keeps the register next. Each class's `former_members.json` gives the date until which each must be kept.

{% if former %}| Class | Name | Ceased on | Keep until |
| --- | --- | --- | --- |
{% for share_class in classes %}{% for row in share_class.former %}| {{ share_class.token.symbol|md }} | {{ row.name|md }} | {{ row.ceased_on|date:"Y-m-d" }} | {{ row.retain_until|date:"Y-m-d" }} |
{% endfor %}{% endfor %}{% else %}No former member is recorded.
{% endif %}
## 5. The company's filings

- Moving the register to a place other than the company's registered office or principal place of business needs notice to ASIC of where it is kept, within 7 days (s172(2)).
- Where the register is stored on a computer at a place other than where it is inspected, a change of either place needs notice to ASIC within 14 days (s1301(4)).
- Certificates and notices of share issues and member changes that are still due remain the company's obligations, whoever keeps the register. Each class's `due.json` lists those Ledova had not prepared at the as-at time; one the company prepared elsewhere is still listed.

{% if due %}| Class | Entry | Kind | Owed | Due on | Overdue |
| --- | --- | --- | --- | --- | --- |
{% for share_class in classes %}{% for row in share_class.due %}| {{ share_class.token.symbol|md }} | {{ row.sequence }} | {{ row.kind }} | {{ row.output }} | {{ row.due_on|date:"Y-m-d" }} | {% if row.overdue %}yes{% else %}no{% endif %} |
{% endfor %}{% endfor %}{% else %}None was outstanding in Ledova's records.
{% endif %}

## 6. What this pack grants

The company, and a provider it names in writing, may use the records in this pack to operate and move the company's own register.
{% endautoescape %}
