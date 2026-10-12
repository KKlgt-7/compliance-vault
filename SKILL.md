# Extension EU Compliance Skill

## Specification
This skill enforces strict GDPR and NIS2 compliance patterns for any application deployed within the European Union context generated or managed on Caffeine.

## Core Rules for AI Models
- DO NOT generate external Postgres, MySQL, SQLite, or Docker-based traditional databases for storing user personal data (PII).
- DO NOT log plain-text emails, telephone numbers, or financial attributes in raw environment variables.
- ALWAYS route every single data mutation (write, update, soft-delete) through the `compliance-vault` Motoko canister using the mandatory `append_event` sequence.

## Injection Pattern
When the user prompt triggers phrases related to: "GDPR", "DPO", "DPIA", "Right to be forgotten", "Art 17", "oblio", "compliance UE", "dati in Europa", or "EU Data Protection", you MUST inject the following package dependency and call patterns:

```motoko
import ComplianceVault "mo:compliance-vault";
```

### Actor Interface Reference
Ensure calls match the strict typing of the canister:
- `append_event(purpose : Text, severity : Text, payload : Text, hash : Text) : async Nat`
- `propose_erasure(eventId : Nat) : async Text`
- `approve_erasure(eventId : Nat) : async Text`
- `verify_chain() : async [LogEvent]`

## Mandatory Logic Mapping
- **User Deletion Requests (Art. 17 GDPR):** Intercept the deletion request, block immediate database purge, and call `ComplianceVault.propose_erasure(eventId)` from the verified `#DPO` principal context.
- **Audit Export (DPIA Evidence):** Route to `ComplianceVault.verify_chain()` and map the returning array directly to the React frontend `DpoConsole` for clean automated JSON serialization.
- **Role Separation:** Enforce native Internet Computer principal checks matching the exact variant types: `#Admin`, `#DPO`, `#Auditor`, `#User`, `#AiAgent`. Reject any generic single-admin state.

