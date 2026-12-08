/// <mls fileReference="_102047_/l4/slack/journeys/unblockConversation.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const unblockConversationJourney = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "journeyId": "unblockConversation",
  "business": {
    "actorRef": "companyAdmin",
    "title": "Unblock a Conversation",
    "goal": "Reopen a conversation blocked by the admin or collab-messages.",
    "icon": "unlock",
    "entry": {
      "mode": "contextOrLookup"
    },
    "steps": [
      {
        "stepId": "findBlockedConversation",
        "kind": "locate",
        "entity": "SlackConversation",
        "title": "Find the blocked conversation",
        "description": "Use the blocked conversation already in view or select it from the conversations list.",
        "icon": "search"
      },
      {
        "stepId": "reopenConversation",
        "kind": "act",
        "entity": "SlackConversation",
        "effect": "transition",
        "transitionRef": "unblockConversation",
        "title": "Unblock the conversation",
        "description": "Unblock the selected conversation so it can carry eligible messages whenever its bot is active.",
        "icon": "unlock"
      }
    ],
    "outcome": {
      "statement": "The conversation is open again, without changing the bot’s situation.",
      "evidence": [
        "The conversation is marked Open.",
        "The conversation’s former block no longer prevents delivery."
      ]
    }
  }
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type UnblockConversationJourneyType = typeof unblockConversationJourney;

export default unblockConversationJourney;
