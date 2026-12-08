/// <mls fileReference="_102047_/l4/slack/journeys/activateBot.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const activateBotJourney = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "journeyId": "activateBot",
  "business": {
    "actorRef": "companyAdmin",
    "title": "Check and Activate the Bot",
    "goal": "Verify the registered bot with Slack and start carrying messages in one action.",
    "icon": "circle-check",
    "entry": {
      "mode": "contextOrLookup"
    },
    "steps": [
      {
        "stepId": "findRegisteredBot",
        "kind": "locate",
        "entity": "SlackBot",
        "title": "Find the registered bot",
        "description": "Use the bot already in view or open the company’s registered Slack bot.",
        "icon": "search"
      },
      {
        "stepId": "checkAndActivateBot",
        "kind": "act",
        "entity": "SlackBot",
        "effect": "transition",
        "transitionRef": "activateBot",
        "title": "Check and activate bot",
        "description": "Check and activate the bot in one action, saving the bot name, workspace name, date and successful result when Slack verifies it, or showing Slack’s reason without saving the failed check or changing the bot.",
        "icon": "circle-check"
      }
    ],
    "outcome": {
      "statement": "A verified bot starts carrying messages; an unsuccessful check leaves it unchanged.",
      "evidence": [
        "After a successful check, the bot is Active and displays the bot and workspace names reported by Slack along with the successful check and its date.",
        "On failure, Slack’s reason is shown and the bot’s previous situation and saved check details are unchanged."
      ]
    }
  }
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type ActivateBotJourneyType = typeof activateBotJourney;

export default activateBotJourney;
