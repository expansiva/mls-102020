/// <mls fileReference="_102047_/l4/slack/journeys/reviewAudit.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const reviewAuditJourney = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "journeyId": "reviewAudit",
  "business": {
    "actorRef": "companyAdmin",
    "title": "Review the Message Audit",
    "goal": "Find and review retained records of Slack messages and delivery attempts.",
    "icon": "list",
    "entry": {
      "mode": "coldStart"
    },
    "steps": [
      {
        "stepId": "filterMessageAudit",
        "kind": "locate",
        "entity": "MessageAuditRecord",
        "title": "Filter the message audit",
        "description": "Find audit entries using the period, conversation, direction and result filters as needed.",
        "icon": "filter"
      },
      {
        "stepId": "readMessageOutcomes",
        "kind": "inspect",
        "entity": "MessageAuditRecord",
        "title": "Read message outcomes",
        "description": "Review matching inbound and outbound messages and their delivered, refused or failed results, including any recorded refusal or failure reason.",
        "icon": "list"
      }
    ],
    "outcome": {
      "statement": "The admin can see what was delivered, refused or failed without changing the audit.",
      "evidence": [
        "The audit lists records within the 90-day retention period that match the selected filters.",
        "Refused and failed attempts show their recorded reasons."
      ]
    }
  }
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type ReviewAuditJourneyType = typeof reviewAuditJourney;

export default reviewAuditJourney;
