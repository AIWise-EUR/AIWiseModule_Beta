-- General AI Orientation. No approvals or releases are created.
begin;
insert into public.workspace_content_scopes(id,kind,name,retired)
values ('general','bachelor','General',false) on conflict(id) do nothing;
do $setup$
declare seed record;
begin
  if not exists (select 1 from public.workspace_content_scopes where id='general' and name='General' and kind='bachelor' and not retired) then
    raise exception 'Incompatible General scope';
  end if;
  for seed in select * from (values
    ('c2','en',$slots${
  "c2.examples": [
    {
      "title": "Comparing two sources",
      "thinking": "Both reports mention longer opening hours. I need to know whether students actually used them.",
      "typing_note": "With two report excerpts attached",
      "typing": "Compare these reports.",
      "processing": "The prompt asks for a broad comparison. A summary of opening hours could miss the question about attendance."
    },
    {
      "title": "Preparing a short talk",
      "thinking": "I have two minutes to explain one surprising result to first-year students.",
      "typing_note": "With a page of notes",
      "typing": "Make slides from these notes.",
      "processing": "The model can group the notes by topic. It has no time limit, audience or priority to guide the selection."
    }
  ],
  "c2.sat_example_title": "Planning a two-minute talk",
  "c2.sat_example": {
    "phases": [
      {
        "label": "Self–AI",
        "steps": [
          {
            "actor": "self",
            "name": "Choose",
            "text": "I pick one finding and draft an explanation."
          },
          {
            "actor": "ai",
            "name": "Suggest",
            "text": "The model suggests two ways to introduce it."
          },
          {
            "actor": "self",
            "name": "Check",
            "text": "I reject an opening that overstates the result."
          },
          {
            "actor": "ai",
            "name": "Revise",
            "text": "The model offers a shorter opening using my wording."
          }
        ]
      },
      {
        "label": "Self–Team",
        "steps": [
          {
            "actor": "team",
            "name": "Test",
            "text": "A classmate listens and points out an unfamiliar term."
          },
          {
            "actor": "self",
            "name": "Revise",
            "text": "I replace the term with an example and time the talk."
          },
          {
            "actor": "team",
            "name": "Review",
            "text": "My classmate repeats the main point in their own words."
          },
          {
            "actor": "self",
            "name": "Decide",
            "text": "I keep the example and cut one detail to stay within two minutes."
          }
        ]
      }
    ],
    "note": "I check the final claim against the original report."
  }
}$slots$::jsonb),
    ('c3','en',$slots${
  "c3.techniques.clear_instruction": {
    "bad": "Summarise this.",
    "good": "List the visitor counts in each excerpt and quote the corresponding sentence."
  },
  "c3.techniques.role": {
    "bad": "Be an expert.",
    "good": "Read as a first-year student. Which term needs a definition?"
  },
  "c3.techniques.task_decomposition": {
    "bad": "Compare the reports.",
    "good": "Identify the dates, match the measures and flag any differences in units."
  },
  "c3.techniques.few_shot": {
    "good": "Use this pattern for each note. “Open until 8 pm” → hours. “32 entries” → visits. Now classify “Open on Sundays”."
  },
  "c3.techniques.chain_of_thought": {
    "bad": "Which report is better?",
    "good": "Which report supports a claim about attendance? Cite the evidence and explain its limits."
  },
  "c3.techniques.output_format": {
    "bad": "Show me the results.",
    "good": "Use a table with columns for report, date and visitor count. Mark missing counts as unknown."
  },
  "c3.critique.read": "The summary says more students visited.",
  "c3.critique.question": "Does a later closing time imply more visitors?",
  "c3.critique.verify": "Only one report gives a count.",
  "c3.critique.decide": "Keep the change in hours and remove the claim about growth.",
  "c3.amd_example": {
    "title": "Checking a summary",
    "intro": "A study room stayed open until 8 pm on one Friday. The log lists 32 visits. Here are three claims from an AI summary.",
    "items": [
      {
        "tag": "adopt",
        "text": "The room closed at 8 pm that Friday.",
        "reason": "The time matches the log."
      },
      {
        "tag": "modify",
        "text": "32 students visited.",
        "reason": "Change students to visits. One person could enter twice."
      },
      {
        "tag": "discard",
        "text": "Longer hours improved grades.",
        "reason": "The log says nothing about grades."
      }
    ]
  },
  "c3.template_compare.md": [
    {
      "heading": "Role",
      "lines": [
        "You are a peer reviewer."
      ]
    },
    {
      "heading": "Task",
      "lines": [
        "Check a summary against my notes."
      ]
    },
    {
      "heading": "Context",
      "lines": [
        "The notes describe a study room.",
        "Log: Friday, open until 8 pm, 32 visits.",
        "Summary: 32 students came on Friday."
      ]
    },
    {
      "heading": "Constraints",
      "lines": [
        "Use only my notes.",
        "Flag missing evidence."
      ]
    },
    {
      "heading": "Output Format",
      "lines": [
        "Give one row per claim."
      ]
    }
  ],
  "c3.template_compare.xml": [
    {
      "tag": "role",
      "lines": [
        "You are a peer reviewer."
      ]
    },
    {
      "tag": "task",
      "lines": [
        "Check a summary against my notes."
      ]
    },
    {
      "tag": "context",
      "lines": [
        "The notes describe a study room.",
        "Log: Friday, open until 8 pm, 32 visits.",
        "Summary: 32 students came on Friday."
      ]
    },
    {
      "tag": "constraints",
      "lines": [
        "Use only my notes.",
        "Flag missing evidence."
      ]
    },
    {
      "tag": "output_format",
      "lines": [
        "Give one row per claim."
      ]
    }
  ],
  "c3.full_example_title": "Check a summary against a visitor log",
  "c3.full_example": [
    {
      "tag": "role",
      "lines": [
        "You are a peer reviewer."
      ]
    },
    {
      "tag": "task",
      "lines": [
        "Check a summary against my notes."
      ]
    },
    {
      "tag": "context",
      "lines": [
        "The notes describe a study room.",
        "Log: Friday, open until 8 pm, 32 visits.",
        "Summary: 32 students came on Friday."
      ]
    },
    {
      "tag": "constraints",
      "lines": [
        "Use only my notes.",
        "Flag missing evidence."
      ]
    },
    {
      "tag": "steps",
      "lines": [
        "Extract each claim.",
        "Find the matching note.",
        "Suggest a correction."
      ]
    },
    {
      "tag": "examples",
      "lines": [
        "Note: 32 visits.",
        "Claim: 32 people.",
        "Correction: 32 visits."
      ]
    },
    {
      "tag": "output_format",
      "lines": [
        "Claim | Evidence | Correction"
      ]
    }
  ]
}$slots$::jsonb),
    ('c2','nl',$slots${
  "c2.examples": [
    {
      "title": "Twee bronnen vergelijken",
      "thinking": "Beide verslagen noemen ruimere openingstijden. Ik wil weten of studenten daar gebruik van maakten.",
      "typing_note": "Met twee fragmenten uit de verslagen",
      "typing": "Vergelijk deze verslagen.",
      "processing": "De vraag is breed. Een vergelijking van openingstijden kan het aantal bezoekers buiten beschouwing laten."
    },
    {
      "title": "Een korte presentatie voorbereiden",
      "thinking": "Ik heb twee minuten om één opvallend resultaat aan eerstejaars uit te leggen.",
      "typing_note": "Met een pagina aantekeningen",
      "typing": "Maak hier dia’s van.",
      "processing": "Het model kan de aantekeningen per onderwerp indelen. De tijdslimiet, doelgroep en prioriteit ontbreken."
    }
  ],
  "c2.sat_example_title": "Een presentatie van twee minuten voorbereiden",
  "c2.sat_example": {
    "phases": [
      {
        "label": "Zelf–AI",
        "steps": [
          {
            "actor": "self",
            "name": "Kiezen",
            "text": "Ik kies één bevinding en schrijf een eerste uitleg."
          },
          {
            "actor": "ai",
            "name": "Voorstellen",
            "text": "Het model stelt twee inleidingen voor."
          },
          {
            "actor": "self",
            "name": "Controleren",
            "text": "Ik schrap een inleiding die het resultaat overdrijft."
          },
          {
            "actor": "ai",
            "name": "Herzien",
            "text": "Het model geeft een kortere inleiding met mijn formulering."
          }
        ]
      },
      {
        "label": "Zelf–Team",
        "steps": [
          {
            "actor": "team",
            "name": "Testen",
            "text": "Een medestudent luistert en wijst een onbekende term aan."
          },
          {
            "actor": "self",
            "name": "Herzien",
            "text": "Ik vervang de term door een voorbeeld en neem de tijd op."
          },
          {
            "actor": "team",
            "name": "Beoordelen",
            "text": "Mijn medestudent herhaalt de kern in eigen woorden."
          },
          {
            "actor": "self",
            "name": "Beslissen",
            "text": "Ik behoud het voorbeeld en schrap een detail om binnen twee minuten te blijven."
          }
        ]
      }
    ],
    "note": "Ik controleer de uiteindelijke bewering in het oorspronkelijke verslag."
  }
}$slots$::jsonb),
    ('c3','nl',$slots${
  "c3.techniques.clear_instruction": {
    "bad": "Vat dit samen.",
    "good": "Geef per fragment het aantal bezoekers en citeer de bijbehorende zin."
  },
  "c3.techniques.role": {
    "bad": "Wees een expert.",
    "good": "Lees als eerstejaarsstudent. Welke term heeft uitleg nodig?"
  },
  "c3.techniques.task_decomposition": {
    "bad": "Vergelijk de verslagen.",
    "good": "Bepaal de datums, koppel de meetwaarden en benoem verschillen in eenheden."
  },
  "c3.techniques.few_shot": {
    "good": "Volg dit patroon. “Open tot 20 uur” → openingstijden. “32 bezoeken” → bezoek. Deel nu “Op zondag open” in."
  },
  "c3.techniques.chain_of_thought": {
    "bad": "Welk verslag is beter?",
    "good": "Welk verslag onderbouwt een uitspraak over bezoek? Citeer het bewijs en leg de beperkingen uit."
  },
  "c3.techniques.output_format": {
    "bad": "Toon de resultaten.",
    "good": "Maak een tabel met verslag, datum en aantal bezoekers. Schrijf onbekend als een aantal ontbreekt."
  },
  "c3.critique.read": "De samenvatting zegt dat er meer studenten kwamen.",
  "c3.critique.question": "Betekent langer open ook meer bezoekers?",
  "c3.critique.verify": "Slechts één verslag noemt een aantal.",
  "c3.critique.decide": "Behoud de nieuwe openingstijden en schrap de uitspraak over groei.",
  "c3.amd_example": {
    "title": "Een samenvatting controleren",
    "intro": "Een studieruimte bleef één vrijdag tot 20 uur open. Het logboek vermeldt 32 bezoeken. Dit zijn drie uitspraken uit een AI-samenvatting.",
    "items": [
      {
        "tag": "adopt",
        "text": "De ruimte sloot die vrijdag om 20 uur.",
        "reason": "De tijd klopt met het logboek."
      },
      {
        "tag": "modify",
        "text": "Er kwamen 32 studenten.",
        "reason": "Vervang studenten door bezoeken. Eén persoon kan twee keer komen."
      },
      {
        "tag": "discard",
        "text": "Langer open leidde tot betere cijfers.",
        "reason": "Het logboek bevat geen cijfers over prestaties."
      }
    ]
  },
  "c3.template_compare.md": [
    {
      "heading": "Role",
      "lines": [
        "Je bent een medestudent die feedback geeft."
      ]
    },
    {
      "heading": "Task",
      "lines": [
        "Controleer een samenvatting aan de hand van mijn notities."
      ]
    },
    {
      "heading": "Context",
      "lines": [
        "De notities gaan over een studieruimte.",
        "Logboek: vrijdag, open tot 20 uur, 32 bezoeken.",
        "Samenvatting: vrijdag kwamen 32 studenten."
      ]
    },
    {
      "heading": "Constraints",
      "lines": [
        "Gebruik alleen mijn notities.",
        "Geef aan waar bewijs ontbreekt."
      ]
    },
    {
      "heading": "Output Format",
      "lines": [
        "Geef één rij per bewering."
      ]
    }
  ],
  "c3.template_compare.xml": [
    {
      "tag": "role",
      "lines": [
        "Je bent een medestudent die feedback geeft."
      ]
    },
    {
      "tag": "task",
      "lines": [
        "Controleer een samenvatting aan de hand van mijn notities."
      ]
    },
    {
      "tag": "context",
      "lines": [
        "De notities gaan over een studieruimte.",
        "Logboek: vrijdag, open tot 20 uur, 32 bezoeken.",
        "Samenvatting: vrijdag kwamen 32 studenten."
      ]
    },
    {
      "tag": "constraints",
      "lines": [
        "Gebruik alleen mijn notities.",
        "Geef aan waar bewijs ontbreekt."
      ]
    },
    {
      "tag": "output_format",
      "lines": [
        "Geef één rij per bewering."
      ]
    }
  ],
  "c3.full_example_title": "Een samenvatting controleren met een bezoekerslogboek",
  "c3.full_example": [
    {
      "tag": "role",
      "lines": [
        "Je bent een medestudent die feedback geeft."
      ]
    },
    {
      "tag": "task",
      "lines": [
        "Controleer een samenvatting aan de hand van mijn notities."
      ]
    },
    {
      "tag": "context",
      "lines": [
        "De notities gaan over een studieruimte.",
        "Logboek: vrijdag, open tot 20 uur, 32 bezoeken.",
        "Samenvatting: vrijdag kwamen 32 studenten."
      ]
    },
    {
      "tag": "constraints",
      "lines": [
        "Gebruik alleen mijn notities.",
        "Geef aan waar bewijs ontbreekt."
      ]
    },
    {
      "tag": "steps",
      "lines": [
        "Noteer elke bewering.",
        "Zoek de bijbehorende notitie.",
        "Stel een correctie voor."
      ]
    },
    {
      "tag": "examples",
      "lines": [
        "Notitie: 32 bezoeken.",
        "Bewering: 32 personen.",
        "Correctie: 32 bezoeken."
      ]
    },
    {
      "tag": "output_format",
      "lines": [
        "Bewering | Bewijs | Correctie"
      ]
    }
  ]
}$slots$::jsonb)
  ) as seeds(chapter,locale,slots) loop
    insert into public.workspace_content_sources(course,chapter,locale,slots)
    values ('general',seed.chapter,seed.locale,seed.slots)
    on conflict(course,chapter,locale) do nothing;
    if not exists (select 1 from public.workspace_content_sources where course='general'
      and chapter=seed.chapter and locale=seed.locale and slots=seed.slots) then
      raise exception 'Different General source already exists for % %', seed.chapter, seed.locale;
    end if;
  end loop;
end $setup$;
notify pgrst,'reload schema';
commit;
