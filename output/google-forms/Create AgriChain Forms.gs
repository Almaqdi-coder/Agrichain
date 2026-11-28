/**
 * AgriChain study setup.
 * Run createAgriChainStudy from a standalone Google Apps Script project.
 * Creates two unpublished forms and a private response/observation workbook.
 * No invitations, emails, fake responses, payments or scheduled triggers.
 * Re-running in the same project reuses completed forms and the workbook.
 */
function createAgriChainStudy() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const props = PropertiesService.getScriptProperties();
    let workbook;
    const workbookId = props.getProperty('AGRICHAIN_STUDY_WORKBOOK');
    if (workbookId) {
      workbook = SpreadsheetApp.openById(workbookId);
    } else {
      workbook = SpreadsheetApp.create('AgriChain Study Data');
      props.setProperty('AGRICHAIN_STUDY_WORKBOOK', workbook.getId());
    }
    setupObservationSheets_(workbook);
    const links = [];
    STUDY_FORMS.forEach(function(spec) {
      const idKey = 'AGRICHAIN_FORM_' + spec.key;
      const readyKey = idKey + '_READY';
      const savedId = props.getProperty(idKey);
      let form;
      if (savedId) {
        form = FormApp.openById(savedId);
        if (props.getProperty(readyKey) !== 'yes') {
          throw new Error('An incomplete ' + spec.key + ' form already exists: ' +
            form.getEditUrl() + '. Inspect it before retrying; no duplicate was created.');
        }
      } else {
        form = FormApp.create(spec.title, false);
        props.setProperty(idKey, form.getId());
        form.setDescription(spec.description);
        form.setCollectEmail(false);
        form.setLimitOneResponsePerUser(false);
        form.setIsQuiz(false);
        form.setProgressBar(true);
        form.setShuffleQuestions(false);
        form.setPublishingSummary(false);
        form.setConfirmationMessage('Thank you. If you consented, your feedback will help improve AgriChain. If you declined, no study questions were requested.');
        spec.items.forEach(function(item) { addStudyItem_(form, item); });
        form.setDestination(FormApp.DestinationType.SPREADSHEET, workbook.getId());
        props.setProperty(readyKey, 'yes');
      }
      links.push([spec.title, form.getEditUrl(), form.getPublishedUrl(), 'Draft - review and publish manually']);
      Logger.log(spec.title + ' EDIT: ' + form.getEditUrl());
      Logger.log(spec.title + ' RESPONDER LINK (inactive until published): ' + form.getPublishedUrl());
    });
    const index = workbook.getSheetByName('Study links') || workbook.insertSheet('Study links');
    index.getRange(1,1,1,4).setValues([['Study','Edit link - keep private','Responder link','Status']]);
    index.getRange(2,1,links.length,4).setValues(links);
    index.setFrozenRows(1);
    index.autoResizeColumns(1,4);
    Logger.log('DATA AND TASK OBSERVATIONS: ' + workbook.getUrl());
    Logger.log('Review both forms, preview both consent paths, and obtain supervisor agreement before publishing or recruiting.');
  } finally {
    lock.releaseLock();
  }
}

function addStudyItem_(form, item) {
  if (item.pageBreakItem) {
    form.addPageBreakItem().setTitle(item.title);
    return;
  }
  if (item.textItem) {
    form.addSectionHeaderItem().setTitle(item.title).setHelpText(item.description || '');
    return;
  }
  const q = item.questionItem.question;
  let target;
  if (q.choiceQuestion) {
    target = form.addMultipleChoiceItem().setTitle(item.title);
    const options = q.choiceQuestion.options;
    if (options.some(function(o) { return !!o.goToAction; })) {
      target.setChoices(options.map(function(o) {
        const navigation = o.goToAction === 'SUBMIT_FORM' ?
          FormApp.PageNavigationType.SUBMIT : FormApp.PageNavigationType.CONTINUE;
        return target.createChoice(o.value, navigation);
      }));
    } else {
      target.setChoiceValues(options.map(function(o) { return o.value; }));
    }
  } else {
    target = q.textQuestion.paragraph ? form.addParagraphTextItem() : form.addTextItem();
    target.setTitle(item.title);
  }
  target.setRequired(!!q.required);
  if (item.description) target.setHelpText(item.description);
}

function setupObservationSheets_(workbook) {
  // These are planned task assignments, not participant findings.
  const roles = [
    ['Administrator','AD1','Register a test participant','Correct role is recorded','AD2','Update the public profile','Saved details appear in the registry'],
    ['Supplier','SU1','Record an input for the named producer','Correct producer and quantity recorded','SU2','Find the resulting input record','Correct input ID and details found'],
    ['Producer','PR1','Register a batch with a balanced packing plan','Batch and exact quantities saved','PR2','Find and explain review and packing status','Status explained correctly'],
    ['Certifier','CE1','Review an eligible controlled batch','Approval follows configured registry rules','CE2','Issue final certificate when eligible','Certificate follows configured registry order'],
    ['Packager','PA1','Receive eligible assigned goods','Receipt quantity and identity match','PA2','Pack and release prepared eligible goods','Plan quantities and seals match; release eligible'],
    ['Transporter','TR1','Attempt collection with an incorrect seal','Mismatch is blocked and understood','TR2','Record matching collection and delivery','Only the assigned matching package moves'],
    ['Retailer','RE1','Confirm receipt of a delivered package','Matching receipt saved','RE2','Open or download verification label','QR or seal resolves to correct package'],
    ['Consumer','CO1','Verify a valid seal or QR','Correct history found','CO2','Compare an unknown held or revoked example','Problem example not treated as valid']
  ];
  if (!workbook.getSheetByName('Task observations')) {
    const sheet = workbook.insertSheet('Task observations');
    const headers = ['Participant code','Assigned role','Task ID','Task instruction','Success evidence',
      'Session date','Build and registry version','Outcome I A F W','Elapsed seconds',
      'Wallet or network delay seconds','Errors observed','Task-specific help','Observer notes'];
    sheet.getRange(1,1,1,headers.length).setValues([headers]);
    const rows = [];
    let participant = 1;
    roles.forEach(function(r) {
      for (let copy=0; copy<2; copy++) {
        const code = 'U' + String(participant++).padStart(2,'0');
        rows.push([code,r[0],r[1],r[2],r[3],'','','','','','','','']);
        rows.push([code,r[0],r[4],r[5],r[6],'','','','','','','','']);
      }
    });
    sheet.getRange(2,1,rows.length,headers.length).setValues(rows);
    sheet.setFrozenRows(1);
    sheet.getRange(1,1,rows.length+1,headers.length).setWrap(true);
    sheet.setColumnWidths(1,3,120);
    sheet.setColumnWidths(4,2,300);
    sheet.setColumnWidths(6,8,160);
  }
  if (!workbook.getSheetByName('Expert issue log')) {
    const sheet = workbook.insertSheet('Expert issue log');
    sheet.getRange(1,1,1,11).setValues([['Issue ID','Reviewer code','Criterion E1-E10','Screen or task',
      'Evidence','Severity','Recommendation','Fix made','Retest date','Retest result','Status']]);
    sheet.setFrozenRows(1);
    sheet.setColumnWidths(1,11,170);
  }
}

const STUDY_FORMS = [
  {
    "key": "expert",
    "title": "AgriChain Expert Review",
    "description": "Independent expert evaluation of the AgriChain agricultural product traceability prototype. Complete after reviewing the supplied scenarios. Allow 45 to 60 minutes for the review and approximately 10 minutes for this form. This project-specific questionnaire is for formative evaluation, not a standardised psychometric scale.",
    "items": [
      {
        "title": "Consent to participate",
        "description": "Participation is voluntary. You may stop before submitting. Responses will be reported using participant codes. Do not enter passwords, private keys or wallet recovery phrases.",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "I am 18 or older, understand the study, and agree to participate.",
                  "goToAction": "NEXT_SECTION"
                },
                {
                  "value": "I do not agree to participate.",
                  "goToAction": "SUBMIT_FORM"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "Reviewer background",
        "pageBreakItem": {}
      },
      {
        "title": "Reviewer code",
        "description": "Use the assigned code, for example E01. Do not enter your name.",
        "questionItem": {
          "question": {
            "required": true,
            "textQuestion": {
              "paragraph": false
            }
          }
        }
      },
      {
        "title": "Session date and AgriChain build or registry version",
        "description": "The facilitator will provide these details.",
        "questionItem": {
          "question": {
            "required": true,
            "textQuestion": {
              "paragraph": false
            }
          }
        }
      },
      {
        "title": "Relevant qualifications and area of expertise",
        "questionItem": {
          "question": {
            "required": true,
            "textQuestion": {
              "paragraph": true
            }
          }
        }
      },
      {
        "title": "Years of relevant experience",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "Less than 1 year"
                },
                {
                  "value": "1 to 3 years"
                },
                {
                  "value": "4 to 7 years"
                },
                {
                  "value": "8 years or more"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "Expert assessment",
        "pageBreakItem": {}
      },
      {
        "title": "Instructions",
        "description": "Use the prototype and scenario pack before answering. Inspect role access, inspection and certification order, packing and seal quantities, delivery, error recovery, mobile and keyboard access, and valid versus problem verification records. Rate only what you assessed.",
        "textItem": {}
      },
      {
        "title": "E1 The purpose of each workspace and its next action are clear.",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "1 Very poor"
                },
                {
                  "value": "2 Poor"
                },
                {
                  "value": "3 Adequate"
                },
                {
                  "value": "4 Good"
                },
                {
                  "value": "5 Very good"
                },
                {
                  "value": "NA Not assessed"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "E2 Navigation, labels, instructions and feedback are consistent.",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "1 Very poor"
                },
                {
                  "value": "2 Poor"
                },
                {
                  "value": "3 Adequate"
                },
                {
                  "value": "4 Good"
                },
                {
                  "value": "5 Very good"
                },
                {
                  "value": "NA Not assessed"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "E3 Role access and available actions match the assigned responsibilities.",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "1 Very poor"
                },
                {
                  "value": "2 Poor"
                },
                {
                  "value": "3 Adequate"
                },
                {
                  "value": "4 Good"
                },
                {
                  "value": "5 Very good"
                },
                {
                  "value": "NA Not assessed"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "E4 Inspection, certification and packing order match the selected registry version.",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "1 Very poor"
                },
                {
                  "value": "2 Poor"
                },
                {
                  "value": "3 Adequate"
                },
                {
                  "value": "4 Good"
                },
                {
                  "value": "5 Very good"
                },
                {
                  "value": "NA Not assessed"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "E5 Packing quantities, package seals and delivery assignments are understandable.",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "1 Very poor"
                },
                {
                  "value": "2 Poor"
                },
                {
                  "value": "3 Adequate"
                },
                {
                  "value": "4 Good"
                },
                {
                  "value": "5 Very good"
                },
                {
                  "value": "NA Not assessed"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "E6 Errors and rejected wallet requests provide a useful recovery path.",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "1 Very poor"
                },
                {
                  "value": "2 Poor"
                },
                {
                  "value": "3 Adequate"
                },
                {
                  "value": "4 Good"
                },
                {
                  "value": "5 Very good"
                },
                {
                  "value": "NA Not assessed"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "E7 Verification clearly distinguishes valid, held, unknown and revoked records.",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "1 Very poor"
                },
                {
                  "value": "2 Poor"
                },
                {
                  "value": "3 Adequate"
                },
                {
                  "value": "4 Good"
                },
                {
                  "value": "5 Very good"
                },
                {
                  "value": "NA Not assessed"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "E8 Claims about origin, certificates and physical assurance are appropriately qualified.",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "1 Very poor"
                },
                {
                  "value": "2 Poor"
                },
                {
                  "value": "3 Adequate"
                },
                {
                  "value": "4 Good"
                },
                {
                  "value": "5 Very good"
                },
                {
                  "value": "NA Not assessed"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "E9 Keyboard interaction, text, forms and mobile layout are usable.",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "1 Very poor"
                },
                {
                  "value": "2 Poor"
                },
                {
                  "value": "3 Adequate"
                },
                {
                  "value": "4 Good"
                },
                {
                  "value": "5 Very good"
                },
                {
                  "value": "NA Not assessed"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "E10 The prototype is suitable for a supervised user acceptance study.",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "1 Very poor"
                },
                {
                  "value": "2 Poor"
                },
                {
                  "value": "3 Adequate"
                },
                {
                  "value": "4 Good"
                },
                {
                  "value": "5 Very good"
                },
                {
                  "value": "NA Not assessed"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "Findings and recommendation",
        "pageBreakItem": {}
      },
      {
        "title": "Problems found and supporting evidence",
        "description": "For each issue include the screen or task, what happened, expected behaviour and severity. Critical: unsafe or misleading result or blocked core task. Major: substantial help or workaround. Minor: recoverable friction. Cosmetic: presentation only. If none, say no issues observed.",
        "questionItem": {
          "question": {
            "required": false,
            "textQuestion": {
              "paragraph": true
            }
          }
        }
      },
      {
        "title": "Recommended changes",
        "questionItem": {
          "question": {
            "required": false,
            "textQuestion": {
              "paragraph": true
            }
          }
        }
      },
      {
        "title": "Recommendation",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "Proceed to the user study"
                },
                {
                  "value": "Proceed after fixes"
                },
                {
                  "value": "Further expert review required"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "Explain your recommendation",
        "questionItem": {
          "question": {
            "required": true,
            "textQuestion": {
              "paragraph": true
            }
          }
        }
      }
    ]
  },
  {
    "key": "user",
    "title": "AgriChain User Acceptance Study",
    "description": "Evaluate the AgriChain agricultural product traceability prototype after completing your assigned tasks. This questionnaire takes about 5 to 10 minutes. Use only your assigned participant code. Participation is voluntary.",
    "items": [
      {
        "title": "Consent to participate",
        "description": "Participation is voluntary. You may stop before submitting. Responses will be reported using participant codes. Do not enter passwords, private keys or wallet recovery phrases.",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "I am 18 or older, understand the study, and agree to participate.",
                  "goToAction": "NEXT_SECTION"
                },
                {
                  "value": "I do not agree to participate.",
                  "goToAction": "SUBMIT_FORM"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "Participant background",
        "pageBreakItem": {}
      },
      {
        "title": "Participant code",
        "description": "Use the assigned code, for example U01. Do not enter your name.",
        "questionItem": {
          "question": {
            "required": true,
            "textQuestion": {
              "paragraph": false
            }
          }
        }
      },
      {
        "title": "Session date and AgriChain build or registry version",
        "description": "The facilitator will provide these details.",
        "questionItem": {
          "question": {
            "required": true,
            "textQuestion": {
              "paragraph": false
            }
          }
        }
      },
      {
        "title": "Assigned role",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "Administrator"
                },
                {
                  "value": "Supplier"
                },
                {
                  "value": "Producer"
                },
                {
                  "value": "Certifier"
                },
                {
                  "value": "Packager"
                },
                {
                  "value": "Transporter"
                },
                {
                  "value": "Retailer"
                },
                {
                  "value": "Consumer"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "Participation background",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "I have relevant professional or practical experience"
                },
                {
                  "value": "I am testing as a proxy user"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "Age band",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "18 to 24"
                },
                {
                  "value": "25 to 34"
                },
                {
                  "value": "35 to 44"
                },
                {
                  "value": "45 or older"
                },
                {
                  "value": "Prefer not to say"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "Highest education level",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "Secondary"
                },
                {
                  "value": "Diploma"
                },
                {
                  "value": "Degree"
                },
                {
                  "value": "Postgraduate"
                },
                {
                  "value": "Other"
                },
                {
                  "value": "Prefer not to say"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "Gender",
        "description": "Optional; you may leave this blank.",
        "questionItem": {
          "question": {
            "required": false,
            "textQuestion": {
              "paragraph": false
            }
          }
        }
      },
      {
        "title": "Relevant role experience",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "None"
                },
                {
                  "value": "Less than 1 year"
                },
                {
                  "value": "1 to 5 years"
                },
                {
                  "value": "More than 5 years"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "Previous use of websites",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "None"
                },
                {
                  "value": "Some"
                },
                {
                  "value": "Frequent"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "Previous use of digital wallets",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "None"
                },
                {
                  "value": "Some"
                },
                {
                  "value": "Frequent"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "Previous use of QR codes",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "None"
                },
                {
                  "value": "Some"
                },
                {
                  "value": "Frequent"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "After completing your tasks",
        "pageBreakItem": {}
      },
      {
        "title": "Instructions",
        "description": "Answer after using the AgriChain prototype and attempting your assigned tasks. Select one response per statement. Choose NA if you did not encounter that feature. Honest feedback is welcome and will not affect your assessment or access. This is a project-specific questionnaire, not a standardised scale.",
        "textItem": {}
      },
      {
        "title": "U1 I understood where to begin in my assigned workspace.",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "1 Strongly disagree"
                },
                {
                  "value": "2 Disagree"
                },
                {
                  "value": "3 Neutral"
                },
                {
                  "value": "4 Agree"
                },
                {
                  "value": "5 Strongly agree"
                },
                {
                  "value": "NA Not applicable"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "U2 The labels and instructions were easy to understand.",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "1 Strongly disagree"
                },
                {
                  "value": "2 Disagree"
                },
                {
                  "value": "3 Neutral"
                },
                {
                  "value": "4 Agree"
                },
                {
                  "value": "5 Strongly agree"
                },
                {
                  "value": "NA Not applicable"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "U3 I could find the records needed for my tasks.",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "1 Strongly disagree"
                },
                {
                  "value": "2 Disagree"
                },
                {
                  "value": "3 Neutral"
                },
                {
                  "value": "4 Agree"
                },
                {
                  "value": "5 Strongly agree"
                },
                {
                  "value": "NA Not applicable"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "U4 The workflow matched what I needed to do in my assigned role.",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "1 Strongly disagree"
                },
                {
                  "value": "2 Disagree"
                },
                {
                  "value": "3 Neutral"
                },
                {
                  "value": "4 Agree"
                },
                {
                  "value": "5 Strongly agree"
                },
                {
                  "value": "NA Not applicable"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "U5 The system made the outcome of my actions clear.",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "1 Strongly disagree"
                },
                {
                  "value": "2 Disagree"
                },
                {
                  "value": "3 Neutral"
                },
                {
                  "value": "4 Agree"
                },
                {
                  "value": "5 Strongly agree"
                },
                {
                  "value": "NA Not applicable"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "U6 I understood how to recover when something went wrong.",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "1 Strongly disagree"
                },
                {
                  "value": "2 Disagree"
                },
                {
                  "value": "3 Neutral"
                },
                {
                  "value": "4 Agree"
                },
                {
                  "value": "5 Strongly agree"
                },
                {
                  "value": "NA Not applicable"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "U7 The wallet confirmation steps were understandable where required.",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "1 Strongly disagree"
                },
                {
                  "value": "2 Disagree"
                },
                {
                  "value": "3 Neutral"
                },
                {
                  "value": "4 Agree"
                },
                {
                  "value": "5 Strongly agree"
                },
                {
                  "value": "NA Not applicable"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "U8 I could distinguish a valid package record from a problem record.",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "1 Strongly disagree"
                },
                {
                  "value": "2 Disagree"
                },
                {
                  "value": "3 Neutral"
                },
                {
                  "value": "4 Agree"
                },
                {
                  "value": "5 Strongly agree"
                },
                {
                  "value": "NA Not applicable"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "U9 AgriChain would be useful for the work or checks represented by my role.",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "1 Strongly disagree"
                },
                {
                  "value": "2 Disagree"
                },
                {
                  "value": "3 Neutral"
                },
                {
                  "value": "4 Agree"
                },
                {
                  "value": "5 Strongly agree"
                },
                {
                  "value": "NA Not applicable"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "U10 Overall, I would accept using this prototype in a supervised pilot.",
        "questionItem": {
          "question": {
            "required": true,
            "choiceQuestion": {
              "type": "RADIO",
              "options": [
                {
                  "value": "1 Strongly disagree"
                },
                {
                  "value": "2 Disagree"
                },
                {
                  "value": "3 Neutral"
                },
                {
                  "value": "4 Agree"
                },
                {
                  "value": "5 Strongly agree"
                },
                {
                  "value": "NA Not applicable"
                }
              ],
              "shuffle": false
            }
          }
        }
      },
      {
        "title": "Your feedback",
        "pageBreakItem": {}
      },
      {
        "title": "What was the most difficult or confusing part?",
        "questionItem": {
          "question": {
            "required": false,
            "textQuestion": {
              "paragraph": true
            }
          }
        }
      },
      {
        "title": "What should be improved before a pilot?",
        "questionItem": {
          "question": {
            "required": false,
            "textQuestion": {
              "paragraph": true
            }
          }
        }
      },
      {
        "title": "Which information would you check before trusting a package record?",
        "questionItem": {
          "question": {
            "required": false,
            "textQuestion": {
              "paragraph": true
            }
          }
        }
      }
    ]
  }
];

