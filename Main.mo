// Copyright (c) 2026 KKlgt-7. All rights reserved.
// Licensed under the GNU Affero General Public License (AGPLv3).

import Time "mo:base/Time";
import Principal "mo:base/Principal";
import Array "mo:base/Array";
import Iter "mo:base/Iter";
import Debug "mo:base/Debug";

actor ComplianceVault {

    public type Role = {
        #Admin;
        #DPO;
        #Auditor;
        #User;
        #AiAgent;
    };

    public type LogEvent = {
        id : Nat;
        timestamp : Int;
        operator : Principal;
        purpose : Text;
        severity : Text; 
        payload : Text; 
        payloadHash : Text; 
    };

    public type ErasureProposal = {
        eventId : Nat;
        proposedBy : Principal;
        approvedBy : ?Principal;
        status : Text; 
    };

    stable var nextEventId : Nat = 0;
    stable var events : [LogEvent] = [];
    stable var proposals : [ErasureProposal] = [];
    stable var userRoles : [(Principal, Role)] = [];

    private query func hasRole(caller : Principal, requiredRole : Role) : Bool {
        var found = false;
        for ((user, role) in Iter.fromArray(userRoles)) {
            if (user == caller and role == requiredRole) { found := true };
        };
        found;
    };

    // APPEND-ONLY AUDIT LOG
    public shared (msg) func append_event(purpose : Text, severity : Text, payload : Text, hash : Text) : async Nat {
        let caller = msg.caller;
        let currentId = nextEventId;
        nextEventId += 1;

        let newEvent : LogEvent = {
            id = currentId;
            timestamp = Time.now();
            operator = caller;
            purpose = purpose;
            severity = severity;
            payload = payload;
            payloadHash = hash;
        };

        events := Array.append<LogEvent>(events, [newEvent]);
        return currentId;
    };

    // ART. 17 GDPR - FASE 1: PROPOSTA DEL DPO
    public shared (msg) func propose_erasure(eventId : Nat) : async Text {
        let caller = msg.caller;
        if (not hasRole(caller, #DPO)) { Debug.trap("Solo il DPO puo proporre la cancellazione") };

        let newProposal : ErasureProposal = {
            eventId = eventId;
            proposedBy = caller;
            approvedBy = null;
            status = "PENDING";
        };

        proposals := Array.append<ErasureProposal>(proposals, [newProposal]);
        return "Proposta registrata. In attesa di approvazione dell'Auditor.";
    };

    // ART. 17 GDPR - FASE 2: APPROVAZIONE AUDITOR E SOVRASCRITTURA SICURA
    public shared (msg) func approve_erasure(eventId : Nat) : async Text {
        let caller = msg.caller;
        if (not hasRole(caller, #Auditor)) { Debug.trap("Solo l'Auditor puo approvare la cancellazione") };

        var proposalFound = false;
        
        let updatedProposals = Array.tabulate<ErasureProposal>(proposals.size(), func(index : Nat) : ErasureProposal {
            let p = proposals[index];
            if (p.eventId == eventId and p.status == "PENDING") {
                proposalFound := true;
                return { eventId = p.eventId; proposedBy = p.proposedBy; approvedBy = ?caller; status = "APPROVED" };
            };
            return p;
        });
        
        if (not proposalFound) { return "Nessuna proposta pendente trovata per questo ID" };
        proposals := updatedProposals;

        let updatedEvents = Array.tabulate<LogEvent>(events.size(), func(index : Nat) : LogEvent {
            let ev = events[index];
            if (ev.id == eventId) {
                return {
                    id = ev.id;
                    timestamp = ev.timestamp;
                    operator = ev.operator;
                    purpose = ev.purpose;
                    severity = ev.severity;
                    payload = "[ERASED]"; 
                    payloadHash = ev.payloadHash; 
                };
            };
            return ev;
        });
        events := updatedEvents;

        return "Cancellazione eseguita a norma Art. 17. Payload rimosso, Hash preservato.";
    };

    public query func verify_chain() : async [LogEvent] {
        return events;
    };
}
