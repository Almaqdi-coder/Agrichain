# Create your AgriChain Google Forms

This pack creates two Google Forms and one linked Google spreadsheet in your account. The questions match the expert review and user acceptance instruments in your testing report. Both forms start as unpublished drafts. No invitations are sent and no responses are fabricated.

## Set up once

1. Open https://script.google.com/ and sign in to the Google account that should own your study data.
2. Select **New project**. Name it **AgriChain Study Setup**.
3. Open the supplied **Create AgriChain Forms.gs** file in a text editor. Copy its entire contents, replacing the starter code in the Apps Script editor.
4. Save. In the function selector, choose **createAgriChainStudy**, then click **Run**.
5. Review the Google authorization request. The script needs Google Forms access to create the questionnaires and Google Sheets access to create response storage and observation logs. Continue only in your own project with this code; it does not need Gmail access or send invitations.
6. Open the **Execution log**. It will show the two form edit links and the data spreadsheet link. The same links are also in the spreadsheet's **Study links** tab.
7. Keep edit links and the spreadsheet private. Respondents should receive only the responder link after publication.

Re-running in the same Apps Script project reuses completed forms and the workbook. Do not create another script project unless you want another study pack. If execution reports an incomplete form, inspect the edit link before retrying; the script stops rather than duplicating or erasing questions.

## Review before collecting data

- Confirm the sample size and study arrangements with your supervisor. The report proposes three experts and 16 users, two users per role. These are targets, not actual recruitment figures.
- Review the introduction, consent wording and local institutional requirements. Add your researcher contact and withdrawal/contact arrangements before publication.
- Email collection is off. Do not add names, wallet keys or seed phrases. Check access settings in your own Google account, particularly any university restrictions on external respondents.
- Test the consent page using Preview. Agreement should lead to the questionnaire. Declining should end the form without requesting study answers. A refusal may still leave a consent-only submission; exclude it from study analysis.
- Preview the required questions and NA options. Preview the form on a phone as well as a computer.
- The script does not ask for recording permission because the Google Forms questionnaire does not require recording. Obtain separate consent if you record sessions.
- Publish each form from its editor only when ready. Copy the responder link and test it in a signed-out browser if external participants will use it. Draft responder links will not work until you publish and grant appropriate responder access.
- If you submit practice responses, mark them with a TEST code and exclude them from exported analysis. Avoid deleting production data when removing practice data.

## Collect the expert reviews first

Invite three reviewers covering usability, supply-chain/certification processes, and blockchain/web security. Assign E01, E02 and E03. Give each reviewer the same prototype build, scenario pack and instructions, plus the expert responder link.

Allow 45 to 60 minutes for inspection. Ask reviewers to use the actual prototype before scoring E1 to E10. Transfer actionable issues to **Expert issue log**, including severity, evidence, fixes and retest outcomes. Address major problems before the user study. Ratings are opinions, not proofs of security or physical authenticity.

## Then conduct user sessions

Assign U01 to U16 and the corresponding roles in **Task observations**. If your approved sample differs, edit the planned assignments before testing. Do not count prefilled assignment rows as recruited participants or task attempts.

Use a separate test blockchain, disposable wallets and prepared records. Your current localhost website is accessible only from the computer running it, so supervised sessions on that computer are the simplest arrangement. A Google Forms link does not make the AgriChain website remotely accessible.

Provide a short orientation and one unscored practice task. Give each user their two role tasks. Prepare all required prior workflow steps independently so a session does not depend on another participant. Record task results yourself; the acceptance questionnaire is completed by the participant afterward.

In the observation tab, use these outcomes:

- **I** Independent completion.
- **A** Completion with task-specific assistance.
- **F** Incorrect, unfinished or timed out.
- **W** Participant withdrew from the task.

Start timing after reading the task. Stop at completion, five minutes or withdrawal. Record wallet/network delays and help separately. Neutral repetition of the task wording is not coaching. Record negative-test success when the expected rejection is understood, such as an incorrect seal being blocked.

Send the user acceptance responder link immediately afterward. Ask users to answer U1 to U10 independently and leave their comments. Use NA when they did not encounter a feature, such as wallet confirmation for consumers.

## Get the data for your report

Form submissions will be routed to response tabs in **AgriChain Study Data**. **Task observations** and **Expert issue log** are completed by you. The script creates no automatic scores or acceptance claims.

After data collection, export the spreadsheet as Excel, or download the relevant tabs as CSV. Share the anonymised export here, excluding consent-only refusals, practice records and identifying details. I can then calculate and write:

- Actual participant counts and task attempts by role.
- Independent completion rate: I divided by I plus A plus F, multiplied by 100. Report withdrawals separately.
- Median and range of independent completion times by task, with assisted times and timeouts reported separately.
- Expert and user rating distributions, medians and ranges with valid denominators.
- U10 overall acceptance: ratings 4 or 5 divided by valid numeric U10 responses, multiplied by 100.
- Recurring comments, improvement priorities and charts based on actual observations.

Do not convert NA, missing responses or unattempted planned rows to zero. Do not combine expert ratings and user ratings into one score. Retain anonymous codes to identify accidental duplicate submissions and resolve them consistently.

## Official Google references

- Standalone Apps Script projects: https://developers.google.com/apps-script/guides/standalone
- Google Forms creation and publication methods: https://developers.google.com/apps-script/reference/forms/form-app
- Form settings and response destinations: https://developers.google.com/apps-script/reference/forms/form

The Apps Script has been checked locally for syntax and setup behaviour. It has not been executed in your Google account. The connected Forms service returned server errors, so no live form links could be verified from this chat.
