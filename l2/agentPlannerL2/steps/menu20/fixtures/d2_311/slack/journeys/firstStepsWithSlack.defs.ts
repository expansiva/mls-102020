/// <mls fileReference="_102047_/l4/slack/journeys/firstStepsWithSlack.defs.ts" enhancement="_blank"/>

import type { Ns5JourneyArtifact, Ns5Readonly } from '/_102035_/l2/solution/types.js';

export const firstStepsWithSlackJourney = {
  "business": {
    "goal": "Explain the first steps with Slack to a company admin who has no bot registered yet, without changing anything.",
    "icon": "book-open",
    "entry": {
      "mode": "coldStart"
    },
    "steps": [
      {
        "icon": "key",
        "kind": "explain",
        "title": "Where the access key comes from",
        "entity": "SlackBot",
        "stepId": "whereAccessKeyComesFrom",
        "description": "Understand that the access key is created on Slack, outside this app, and is pasted here when the bot is registered; if it is missing or invalid, check that it was copied from the correct Slack app."
      },
      {
        "icon": "plus",
        "kind": "explain",
        "title": "Register the bot",
        "entity": "SlackBot",
        "stepId": "registerTheBot",
        "description": "Understand that registering the bot here means informing its name, audience, the agent that answers and the access key; if registration is refused, check that no other non-deactivated bot already exists."
      },
      {
        "icon": "toggle-right",
        "kind": "explain",
        "title": "Check and activate the bot",
        "entity": "SlackBot",
        "stepId": "checkAndActivateTheBot",
        "description": "Understand that the bot does not answer until it is activated; if it stays silent, check that it is activated and not paused or deactivated."
      },
      {
        "icon": "message-circle",
        "kind": "explain",
        "title": "Send the first message",
        "entity": "SlackConversation",
        "stepId": "firstMessage",
        "description": "Understand that the first message is sent on Slack and the conversation then appears here; if no conversation appears, check that the bot is activated and the message was sent to the right bot."
      }
    ],
    "title": "First steps with Slack",
    "outcome": {
      "evidence": [
        "The admin can explain where the access key is created and where it is pasted.",
        "The admin can list what is needed to register the bot: name, audience, answering agent and access key.",
        "The admin knows the bot does not answer until it is activated and what to check if it stays silent.",
        "The admin knows the first message is sent on Slack and the conversation then appears here."
      ],
      "statement": "The company admin understands where the access key comes from, how to register the bot, how to activate it, and how the first conversation appears."
    },
    "actorRef": "companyAdmin"
  },
  "journeyId": "firstStepsWithSlack",
  "schemaVersion": "2026-09-10-ns5-journey-v1"
} as const satisfies Ns5Readonly<Ns5JourneyArtifact>;

export type FirstStepsWithSlackJourneyType = typeof firstStepsWithSlackJourney;

export default firstStepsWithSlackJourney;
