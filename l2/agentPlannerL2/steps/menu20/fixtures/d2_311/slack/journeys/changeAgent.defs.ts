/// <mls fileReference="_102047_/l4/slack/journeys/changeAgent.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const changeAgentJourney = {
  "schemaVersion": "2026-09-10-ns5-journey-v1",
  "journeyId": "changeAgent",
  "business": {
    "actorRef": "companyAdmin",
    "title": "Change the Answering Agent",
    "goal": "Choose a different collab-messages agent to answer the bot’s conversations.",
    "icon": "replace",
    "entry": {
      "mode": "contextOrLookup"
    },
    "steps": [
      {
        "stepId": "findBotForAgentChange",
        "kind": "locate",
        "entity": "SlackBot",
        "title": "Find the Slack bot",
        "description": "Use the bot already in view or open it from the module.",
        "icon": "search"
      },
      {
        "stepId": "findReplacementAgent",
        "kind": "locate",
        "entity": "Agent",
        "title": "Find a replacement agent",
        "description": "Find the replacement among the available collab-messages agents.",
        "icon": "search"
      },
      {
        "stepId": "saveAnsweringAgent",
        "kind": "act",
        "entity": "SlackBot",
        "effect": "update",
        "title": "Save the new agent",
        "description": "Save the selected agent as the bot’s answering agent without changing what the agent is allowed to do.",
        "icon": "replace"
      }
    ],
    "outcome": {
      "statement": "The selected agent is now assigned to answer the bot’s conversations.",
      "evidence": [
        "The bot displays the newly selected answering agent.",
        "The bot’s situation is unchanged."
      ]
    }
  }
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type ChangeAgentJourneyType = typeof changeAgentJourney;

export default changeAgentJourney;
