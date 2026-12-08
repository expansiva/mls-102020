/// <mls fileReference="_102047_/l4/slack/journeys/deactivateBot.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const deactivateBotJourney = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "journeyId": "deactivateBot",
  "business": {
    "actorRef": "companyAdmin",
    "title": "Deactivate the Bot",
    "goal": "Retire the Slack bot while keeping its conversations and retained audit readable.",
    "icon": "archive",
    "entry": {
      "mode": "contextOrLookup"
    },
    "steps": [
      {
        "stepId": "findBotToDeactivate",
        "kind": "locate",
        "entity": "SlackBot",
        "title": "Find the Slack bot",
        "description": "Use the bot already in view or open the bot that is no longer needed.",
        "icon": "search"
      },
      {
        "stepId": "retireBot",
        "kind": "act",
        "entity": "SlackBot",
        "effect": "transition",
        "transitionRef": "deactivateBot",
        "title": "Deactivate the bot",
        "description": "Deactivate the bot to stop it carrying messages without deleting it.",
        "icon": "archive"
      }
    ],
    "outcome": {
      "statement": "The bot no longer carries messages, and its history remains readable within the audit retention period.",
      "evidence": [
        "The bot is marked Deactivated.",
        "Its conversations and audit entries still within the retention period can be opened."
      ]
    }
  }
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type DeactivateBotJourneyType = typeof deactivateBotJourney;

export default deactivateBotJourney;
