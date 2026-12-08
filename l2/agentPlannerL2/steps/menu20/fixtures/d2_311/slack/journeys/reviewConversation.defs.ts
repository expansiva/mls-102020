/// <mls fileReference="_102047_/l4/slack/journeys/reviewConversation.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const reviewConversationJourney = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "journeyId": "reviewConversation",
  "business": {
    "actorRef": "companyAdmin",
    "title": "Find and Review a Conversation",
    "goal": "Find a direct Slack conversation and review its details and recent messages.",
    "icon": "messages-square",
    "entry": {
      "mode": "contextOrLookup"
    },
    "steps": [
      {
        "stepId": "findConversation",
        "kind": "locate",
        "entity": "SlackConversation",
        "title": "Find a Slack conversation",
        "description": "Use the conversation already in view or find and open it from the list of direct Slack conversations.",
        "icon": "search"
      },
      {
        "stepId": "reviewConversation",
        "kind": "inspect",
        "entity": "SlackConversation",
        "title": "Review conversation details",
        "description": "Review the Slack display name, first and last message dates, conversation status, identification supplied by collab-messages or Anonymous if none, and who blocked the conversation, when and why if it is blocked.",
        "icon": "message-square"
      },
      {
        "stepId": "readConversationMessages",
        "kind": "inspect",
        "entity": "MessageAuditRecord",
        "title": "Read recent conversation messages",
        "description": "Read the latest audited messages for the selected conversation.",
        "icon": "list"
      }
    ],
    "outcome": {
      "statement": "The admin can review the selected conversation without changing it or identifying its participant.",
      "evidence": [
        "The conversation shows its status and message dates, and displays Anonymous when collab-messages has supplied no identification.",
        "Recent audited messages and any current block details are visible."
      ]
    }
  }
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type ReviewConversationJourneyType = typeof reviewConversationJourney;

export default reviewConversationJourney;
