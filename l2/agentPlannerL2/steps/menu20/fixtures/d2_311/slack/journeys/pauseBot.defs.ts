/// <mls fileReference="_102047_/l4/slack/journeys/pauseBot.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const pauseBotJourney = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "journeyId": "pauseBot",
  "business": {
    "actorRef": "companyAdmin",
    "title": "Pause the Bot",
    "goal": "Temporarily stop the bot from carrying messages and record why.",
    "icon": "pause",
    "entry": {
      "mode": "contextOrLookup"
    },
    "steps": [
      {
        "stepId": "findActiveBot",
        "kind": "locate",
        "entity": "SlackBot",
        "title": "Find the active bot",
        "description": "Use the active bot already in view or open it from the module.",
        "icon": "search"
      },
      {
        "stepId": "pauseDelivery",
        "kind": "act",
        "entity": "SlackBot",
        "effect": "transition",
        "transitionRef": "pauseBot",
        "title": "Pause message delivery",
        "description": "Enter a reason and pause the bot so that it stops carrying messages in both directions.",
        "icon": "pause"
      }
    ],
    "outcome": {
      "statement": "The bot is paused without losing its conversations or audit records.",
      "evidence": [
        "The bot shows Paused and displays who paused it, when and why.",
        "Attempts refused during the pause appear in the audit with a reason."
      ]
    }
  }
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type PauseBotJourneyType = typeof pauseBotJourney;

export default pauseBotJourney;
