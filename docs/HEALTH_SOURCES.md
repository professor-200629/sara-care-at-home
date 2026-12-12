# Where the health answers of 11 Dec 2026 come from

For the doctor who reads them. The texts are our own words; the facts were looked up on these pages on 11 Dec 2026. No doctor has read them yet.
The texts themselves: `app/src/brain/health/data/h1` to `h7`. The 112 older topics (`g1` to `g7`) have no list of sources.

## Please read these first
Places where a wrong word could hurt someone, or where the sources disagree or were thin.
- **Never looked up, written from general NHS and WHO knowledge** (warning signs in `app/src/brain/signs.ts`): button battery swallowed (hospital within two hours), yellow newborn (first day, yellow soles, drinks less: hospital),
  black tarry stool ("no more pain tablets until a doctor has looked"), sickle cell crisis, haemophilia after a blow, kidney stone with fever, broken bone ("eat nothing"), deep cut ("stitches do best in the first hours"),
  swelling behind the ear, yellow eyes with fever and pain ("no pain tablet before a doctor has looked"), a hot joint with fever in adults, what to do while someone is being beaten, low sugar when the person is confused.
- **Looked up for the signs:** oxygen level, a long erection (3 to 4 hours), testicle pain, blood pressure in pregnancy, the helplines (list at the end of this part).
- **Topics to read first:** appendix pain ("do not eat"), cannot pass urine, side effects of medicines (swollen lips = 112, but she never says "stop the medicine"), cholera ("small sips while awake"), rat fever (calf pain),
  hepatitis (free tests "in a phased manner"), ectopic pregnancy, severe allergy, wound after a caesarean, medicine allergy, injury of the genitals.
- **Where the sources differ, or only one was found:** a lump in the neck (Sara: 2 weeks; NHS: 1), a hoarse voice (3 weeks), TB treatment ("six months or more"), no massage of a leg that may have a clot
  (from case reports, doi 10.1186/s12884-020-02924-w and 10.1177/0025817217706645), a limping child (same day), a blue or cold finger (same day), pain after an infection (4 weeks), folliculitis (7 days), hives (2 days),
  a boil in the nose (same day), a breast infection (no better after a day), free and private care for STIs (a NACO guideline of 2007), leech bite and scalp pain (Healthline and Wikipedia only).
- **Left out on purpose:** a painful erection in sickle cell disease is already an emergency after 1 hour; a pregnant woman with a severe allergy should lie on her left side.
- **Pain from 0 to 10** (`ask.ts`): Sara says "hospital now" from 9 and "doctor today" from 7. These limits are ours.
- **The cellulitis text** does not say that a clot in the leg can look the same.
- **Telugu names nobody has confirmed:** సర్పి, పిడుదు, జోరీగ, కొంకి పురుగు, సిబ్బెం, గోరుచుట్టు, బిళ్ళ కట్టడం, పక్కు.
- **Helplines, checked 11 Dec 2026:** 181 women (https://www.myscheme.gov.in/schemes/whl-181), 1906 gas leak (https://iocl.com/NewsDetails/38028), 14567 older people (https://www.pib.gov.in/PressReleasePage.aspx?PRID=1758880),
  help after rape (https://platform.who.int/docs/default-source/mca-documents/policy-documents/guideline/IND-GBV-19-01-GUIDELINE-2014-eng-MLC-for-Survivors-of-sexual-ViOlence.pdf). 1098 (children) only indirectly; the 72 hours
  for medicine against HIV from general knowledge. None of the numbers was called.

## TB (`tuberculosis`)
- https://tbcindia.mohfw.gov.in/faqs/
- https://dghs.mohfw.gov.in/national-tuberculosis-elimination-programme.php
- https://www.who.int/news-room/fact-sheets/detail/tuberculosis
- https://www.nhs.uk/conditions/tuberculosis-tb/

## a bite by a person (`human-bite`)
- https://www.nhs.uk/conditions/animal-and-human-bites/
- https://medlineplus.gov/ency/patientinstructions/000736.htm

## a broken bone (`fracture`)
- https://medlineplus.gov/ency/article/000001.htm
- https://www.nhs.uk/conditions/broken-leg/
- https://www.nhs.uk/conditions/broken-hip/
- https://www.nhs.uk/conditions/sprains-and-strains/
- https://pmc.ncbi.nlm.nih.gov/articles/PMC10331172

## a burning feeling in the hands, legs or feet (`burning-sensation`)
- https://www.nhs.uk/conditions/peripheral-neuropathy/
- https://medlineplus.gov/ency/article/000593.htm
- https://medlineplus.gov/ency/article/003206.htm
- https://www.nhs.uk/conditions/vitamin-b12-or-folate-deficiency-anaemia/

## a cold sore on the lip (`cold-sores`)
- https://www.nhs.uk/conditions/cold-sores/
- https://medlineplus.gov/ency/article/000606.htm

## a foot wound with diabetes (`diabetic-foot`)
- https://medlineplus.gov/diabeticfoot.html
- https://www.cdc.gov/diabetes/diabetes-complications/diabetes-and-your-feet.html
- https://medlineplus.gov/ency/patientinstructions/000081.htm
- https://www.esneft.nhs.uk/service/esneft-community-diabetes-north-east-essex-diabetes-service-needs/guide-to-diabetes-under-esneft-community-diabetes-service-needs/diabetes-foot-care/
- https://www.kentcht.nhs.uk/leaflet/diabetes-footcare-advice/

## a gum boil or pus at a tooth (`dental-abscess`)
- https://www.nhs.uk/conditions/dental-abscess/
- https://medlineplus.gov/ency/article/001060.htm

## a hoarse or lost voice (`hoarse-voice`)
- https://www.nhs.uk/conditions/laryngitis/
- https://www.nidcd.nih.gov/health/hoarseness
- https://medlineplus.gov/ency/article/003054.htm

## a jellyfish sting (`jellyfish-sting`)
- https://www.nhs.uk/conditions/jellyfish-and-other-sea-creature-stings/
- https://incois.gov.in/oceanservices/Jelly/home1.jsp

## a kidney infection (`kidney-infection`)
- https://www.nhs.uk/conditions/kidney-infection/
- https://www.nhs.uk/conditions/urinary-tract-infections-utis/

## a knock or injury to the private parts (`genital-injury`)
- https://medlineplus.gov/ency/article/000044.htm
- https://www.nhs.uk/symptoms/testicle-pain/

## a leech bite (`leech-bite`)
- https://www.healthline.com/health/how-to-remove-a-leech
- https://pmc.ncbi.nlm.nih.gov/articles/PMC3416991/

## a lump or swollen glands in the neck (`neck-lumps`)
- https://www.nhs.uk/conditions/swollen-glands/
- https://medlineplus.gov/ency/article/003097.htm
- https://medlineplus.gov/ency/article/003098.htm

## a lump under the skin (`skin-lumps`)
- https://www.nhs.uk/conditions/lumps/
- https://www.nhs.uk/conditions/lipoma/
- https://www.nhs.uk/conditions/skin-cyst/
- https://www.nhs.uk/conditions/swollen-glands/

## a mole (`moles`)
- https://www.nhs.uk/conditions/moles/
- https://www.nhs.uk/conditions/melanoma-skin-cancer/symptoms/
- https://www.cancer.gov/types/skin/skin-cancer-in-black-or-brown-skin
- https://www.cancer.gov/types/skin/moles-fact-sheet

## a painful or swollen nail (`nail-problems`)
- https://www.nhs.uk/conditions/ingrown-toenail/
- https://medlineplus.gov/ency/article/001444.htm
- https://www.nhs.uk/conditions/nail-problems/
- https://www.nhs.uk/conditions/melanoma-skin-cancer/symptoms/

## a pregnancy outside the womb (`ectopic-pregnancy`)
- https://www.nhs.uk/conditions/ectopic-pregnancy/

## a rash from something that touched the skin (`contact-allergy`)
- https://www.nhs.uk/conditions/contact-dermatitis/
- https://www.nhs.uk/conditions/contact-dermatitis/causes/
- https://medlineplus.gov/ency/article/000869.htm
- https://medlineplus.gov/latexallergy.html

## a scar or a keloid (`scars-keloids`)
- https://www.nhs.uk/conditions/keloid-scars/
- https://www.nhs.uk/conditions/scars/
- https://medlineplus.gov/ency/article/000849.htm

## a severe allergic reaction, called anaphylaxis (`severe-allergy`)
- https://www.nhs.uk/conditions/anaphylaxis/
- https://medlineplus.gov/ency/article/000005.htm
- https://www.sja.org.uk/first-aid-advice/recovery-position/

## a side effect of a medicine (`medicine-side-effect`)
- https://medlineplus.gov/drugreactions.html
- https://www.nhs.uk/conditions/anaphylaxis/
- https://www.nhs.uk/conditions/stevens-johnson-syndrome/
- https://www.nhs.uk/medicines/antibiotics/side-effects/
- https://www.betterhealth.vic.gov.au/health/ServicesAndSupport/safe-medication-use
- https://www.niddk.nih.gov/health-information/digestive-diseases/peptic-ulcers-stomach-ulcers/symptoms-causes

## a sore scalp (`scalp-pain`)
- https://www.healthline.com/health/scalp-tenderness
- https://en.wikipedia.org/wiki/Trichodynia
- https://www.nhs.uk/conditions/shingles/
- https://www.nhs.uk/conditions/temporal-arteritis/
- https://medlineplus.gov/giantcellarteritis.html
- https://medlineplus.gov/ency/article/000823.htm

## a spider, centipede or caterpillar (`spider-centipede-caterpillar`)
- https://medlineplus.gov/spiderbites.html
- https://medlineplus.gov/ency/article/002842.htm
- https://medlineplus.gov/ency/article/002860.htm
- https://medlineplus.gov/ency/article/000033.htm
- https://medlineplus.gov/ency/article/002858.htm
- https://medlineplus.gov/ency/article/002859.htm
- https://www.nhs.uk/conditions/insect-bites-and-stings/

## a stiff body in the morning (`morning-stiffness`)
- https://www.nhs.uk/conditions/rheumatoid-arthritis/symptoms/
- https://www.nhs.uk/conditions/rheumatoid-arthritis/
- https://www.nhs.uk/conditions/osteoarthritis/
- https://www.nhs.uk/conditions/osteoarthritis/treatment/
- https://medlineplus.gov/ency/article/003178.htm
- https://www.nhs.uk/conditions/septic-arthritis/

## a stye or a swollen eyelid (`stye-eyelid`)
- https://www.nhs.uk/conditions/stye/
- https://www.nhs.uk/conditions/eyelid-problems/
- https://medlineplus.gov/ency/article/001009.htm
- https://medlineplus.gov/ency/article/001012.htm

## a sudden urge to pass urine or leaking urine (`bladder-urge`)
- https://www.nhs.uk/conditions/urinary-incontinence/
- https://medlineplus.gov/overactivebladder.html
- https://www.nhs.uk/conditions/urinary-tract-infections-utis/
- https://www.nhs.uk/conditions/back-pain/

## a tick bite (`tick-bite`)
- https://www.cdc.gov/ticks/after-a-tick-bite/index.html
- https://www.cdc.gov/typhus/about/scrub.html
- https://www.nhs.uk/conditions/insect-bites-and-stings/

## a weak hand (`weak-hand-grip`)
- https://www.nhs.uk/conditions/stroke/symptoms/
- https://www.nhs.uk/conditions/carpal-tunnel-syndrome/
- https://www.nhs.uk/conditions/cervical-spondylosis/
- https://medlineplus.gov/ency/article/003174.htm
- https://www.nhs.uk/conditions/peripheral-neuropathy/

## a white coating in the mouth (thrush) (`oral-thrush`)
- https://www.nhs.uk/conditions/oral-thrush-mouth-thrush/
- https://medlineplus.gov/ency/article/000626.htm
- https://medlineplus.gov/ency/article/001046.htm

## an allergy from your work (`work-allergy`)
- https://www.cdc.gov/niosh/asthma/about/index.html
- https://medlineplus.gov/ency/article/000110.htm
- https://medlineplus.gov/ency/article/001089.htm
- https://www.nhs.uk/conditions/contact-dermatitis/causes/

## an allergy to a food (`food-allergy`)
- https://www.nhs.uk/conditions/food-allergy/
- https://medlineplus.gov/ency/article/000817.htm

## an allergy to a medicine (`medicine-allergy`)
- https://medlineplus.gov/ency/article/000819.htm
- https://www.nhs.uk/medicines/antibiotics/
- https://www.nhs.uk/conditions/stevens-johnson-syndrome/

## an allergy to dust, pollen, pets or mould (`air-allergy`)
- https://www.nhs.uk/conditions/allergic-rhinitis/
- https://medlineplus.gov/ency/patientinstructions/000064.htm
- https://medlineplus.gov/ency/patientinstructions/000487.htm
- https://medlineplus.gov/allergy.html

## an infected wound or one that does not heal (`infected-wound`)
- https://medlineplus.gov/ency/article/007645.htm
- https://www.nhs.uk/conditions/cuts-and-grazes/
- https://www.nhs.uk/conditions/leg-ulcer/
- https://www.nhs.uk/conditions/necrotising-fasciitis/
- https://medlineplus.gov/ency/patientinstructions/000040.htm

## an infection in a bone or joint (`bone-joint-infection`)
- https://www.nhs.uk/conditions/osteomyelitis/
- https://www.nhs.uk/conditions/septic-arthritis/

## antibiotics (`antibiotics`)
- https://www.nhs.uk/conditions/antibiotics/
- https://www.cdc.gov/antibiotic-use/about/index.html
- https://medlineplus.gov/antibiotics.html
- https://www.who.int/news-room/fact-sheets/detail/antimicrobial-resistance
- https://www.nhs.uk/medicines/antibiotics/side-effects/

## appendix pain, low on the right side of the belly (`appendix-pain`)
- https://www.nhs.uk/conditions/appendicitis/
- https://medlineplus.gov/ency/article/000256.htm
- https://medlineplus.gov/ency/article/002921.htm
- https://healthy.kaiserpermanente.org/health-wellness/health-encyclopedia/he.possible-appendicitis-care-instructions.ud2117
- https://my.clevelandclinic.org/health/diseases/8095-appendicitis

## bed bug, flea or mite bites (`bug-bites`)
- https://www.nhs.uk/conditions/bedbugs/
- https://www.nhs.uk/conditions/insect-bites-and-stings/

## bed sores or a skin ulcer (`ulcers-bedsores`)
- https://www.nhs.uk/conditions/pressure-sores/
- https://medlineplus.gov/ency/patientinstructions/000147.htm
- https://medlineplus.gov/ency/patientinstructions/000740.htm
- https://www.nhs.uk/conditions/leg-ulcer/

## bleeding between periods, after sex or after menopause (`unexpected-bleeding`)
- https://www.nhs.uk/symptoms/vaginal-bleeding-between-periods-or-after-sex/
- https://www.nhs.uk/conditions/post-menopausal-bleeding/
- https://medlineplus.gov/ency/article/003156.htm

## blisters or peeling skin (`blisters-peeling`)
- https://www.nhs.uk/conditions/blisters/
- https://www.nhs.uk/conditions/sunburn/
- https://www.nhs.uk/conditions/stevens-johnson-syndrome/

## blood in the semen or pain when semen comes out (`semen-pain-blood`)
- https://www.nhs.uk/conditions/blood-in-semen/
- https://medlineplus.gov/ency/article/003163.htm
- https://www.nhs.uk/conditions/prostatitis/
- https://www.nhs.uk/symptoms/testicle-pain/

## bone pain (`bone-pain`)
- https://medlineplus.gov/ency/article/003180.htm
- https://www.nhs.uk/conditions/bone-cancer/symptoms/
- https://www.nhs.uk/conditions/osteomyelitis/
- https://www.nhs.uk/conditions/osteoporosis/
- https://www.nhs.uk/conditions/vitamins-and-minerals/vitamin-d/

## breast swelling, pain or a lump in a man or a boy (`male-breast`)
- https://www.nhs.uk/common-health-questions/mens-health/what-is-gynaecomastia/
- https://medlineplus.gov/ency/article/003165.htm
- https://www.nhs.uk/conditions/breast-cancer-in-men/symptoms-of-breast-cancer-in-men/

## bruises (`bruises`)
- https://medlineplus.gov/ency/article/007213.htm
- https://medlineplus.gov/ency/article/003235.htm
- https://priorymedicalcentre.nhs.uk/bruising-when-it-is-normal-and-when-to-contact-us/
- https://www.nhs.uk/conditions/acute-lymphoblastic-leukaemia/symptoms/

## bumps around hairs or an ingrown hair (`folliculitis-ingrown-hair`)
- https://www.nhs.uk/conditions/ingrown-hairs/
- https://medlineplus.gov/ency/article/000823.htm

## care after an operation (`after-operation`)
- https://medlineplus.gov/ency/patientinstructions/000738.htm
- https://medlineplus.gov/ency/article/007645.htm
- https://www.nhs.uk/tests-and-treatments/having-surgery/recovery/
- https://www.nhs.uk/conditions/deep-vein-thrombosis-dvt/

## cellulitis, a spreading skin infection (`cellulitis`)
- https://www.nhs.uk/conditions/cellulitis/
- https://www.nhs.uk/conditions/necrotising-fasciitis/

## chickenpox (`chickenpox`)
- https://www.nhs.uk/conditions/chickenpox/
- https://www.cdc.gov/chickenpox/treatment/index.html
- https://en.wikipedia.org/wiki/Chickenpox

## cholera (`cholera`)
- https://www.who.int/news-room/fact-sheets/detail/cholera
- https://www.cdc.gov/cholera/signs-symptoms/index.html
- https://www.nhs.uk/conditions/cholera/
- https://www.nhs.uk/conditions/dehydration/

## double vision (`double-vision`)
- https://www.nhs.uk/conditions/double-vision/
- https://medlineplus.gov/ency/article/003029.htm
- https://medlineplus.gov/ency/article/000726.htm

## eczema (`eczema`)
- https://www.nhs.uk/conditions/atopic-eczema/

## endometriosis, fibroids or an ovarian cyst (`endometriosis-fibroids`)
- https://www.nhs.uk/conditions/endometriosis/
- https://www.nhs.uk/conditions/fibroids/
- https://www.nhs.uk/conditions/ovarian-cyst/

## eye pain or trouble with light (`eye-pain-light`)
- https://medlineplus.gov/ency/article/003032.htm
- https://www.nhs.uk/conditions/glaucoma/
- https://www.nhs.uk/conditions/red-eye/
- https://www.cdc.gov/contact-lenses/causes/index.html
- https://www.nhs.uk/conditions/meningitis/

## finger pain (`finger-pain`)
- https://www.nhs.uk/symptoms/hand-pain/finger-pain/
- https://www.nhs.uk/conditions/trigger-finger/
- https://medlineplus.gov/ency/article/003248.htm
- https://medlineplus.gov/ency/article/001444.htm
- https://www.nhs.uk/conditions/raynauds/
- https://www.nhs.uk/conditions/cellulitis/

## food poisoning or a stomach infection (`food-poisoning`)
- https://www.nhs.uk/conditions/food-poisoning/
- https://www.nhs.uk/conditions/diarrhoea-and-vomiting/
- https://www.nhs.uk/conditions/dehydration/

## gallstones or gallbladder pain (`gallbladder-pain`)
- https://www.nhs.uk/conditions/gallstones/
- https://www.niddk.nih.gov/health-information/digestive-diseases/gallstones/symptoms-causes
- https://medlineplus.gov/ency/article/000273.htm

## groin pain or a hernia (`groin-pain-hernia`)
- https://www.nhs.uk/conditions/hernia/
- https://medlineplus.gov/ency/article/000960.htm
- https://medlineplus.gov/ency/article/003111.htm
- https://www.nhs.uk/conditions/testicle-pain/

## hand, foot and mouth disease (`hand-foot-mouth`)
- https://www.nhs.uk/conditions/hand-foot-mouth-disease/
- https://www.cdc.gov/hand-foot-mouth/signs-symptoms/index.html
- https://www.cdc.gov/hand-foot-mouth/about/index.html

## heavy legs or varicose veins (`heavy-legs-veins`)
- https://www.nhs.uk/conditions/varicose-veins/
- https://www.nhs.uk/conditions/varicose-veins/complications/
- https://www.hantsiow.icb.nhs.uk/common-conditions
- https://www.nhs.uk/conditions/deep-vein-thrombosis-dvt/

## heel or foot pain (`heel-foot-pain`)
- https://www.nhs.uk/symptoms/foot-pain/heel-pain/
- https://www.nhs.uk/conditions/plantar-fasciitis/
- https://medlineplus.gov/ency/article/003183.htm

## hepatitis A or E (`hepatitis-a-e`)
- https://www.who.int/news-room/fact-sheets/detail/hepatitis-a
- https://www.who.int/news-room/fact-sheets/detail/hepatitis-e
- https://www.nhs.uk/conditions/hepatitis-a/

## hepatitis B or C (`hepatitis-b-c`)
- https://www.who.int/news-room/fact-sheets/detail/hepatitis-b
- https://www.who.int/news-room/fact-sheets/detail/hepatitis-c
- https://www.nhs.uk/conditions/hepatitis-b/
- https://www.nhs.uk/conditions/hepatitis-c/
- https://nvhcp.mohfw.gov.in/about_us
- https://www.nhs.uk/conditions/cirrhosis/

## hip pain (`hip-pain`)
- https://www.nhs.uk/symptoms/hip-pain/
- https://www.nhs.uk/conditions/broken-hip/
- https://www.nhs.uk/conditions/irritable-hip/

## hives (`hives-angioedema`)
- https://www.nhs.uk/conditions/hives/
- https://www.nhs.uk/conditions/angioedema/

## horsefly or sandfly bites (`fly-bites`)
- https://www.nhs.uk/conditions/insect-bites-and-stings/
- https://www.who.int/news-room/fact-sheets/detail/leishmaniasis
- https://www.who.int/india/health-topics/leishmaniasis
- https://www.cdc.gov/leishmaniasis/about/index.html
- https://ncvbdc.mohfw.gov.in/Doc/SOP_Kala-azar_PKDL_Aug_2020.pdf

## impetigo, crusty sores that spread (`impetigo`)
- https://www.nhs.uk/conditions/impetigo/
- https://medlineplus.gov/ency/article/000860.htm

## itching or pain in the vagina or the skin around it (`vaginal-itch-pain`)
- https://www.nhs.uk/conditions/vaginitis/
- https://www.nhs.uk/conditions/vulvodynia/
- https://www.nhs.uk/conditions/bartholins-cyst/
- https://medlineplus.gov/ency/article/003158.htm

## lasting pain low in the belly in women (`pelvic-pain`)
- https://www.nhs.uk/conditions/pelvic-inflammatory-disease-pid/
- https://www.nhs.uk/conditions/pelvic-pain/

## lice (`lice`)
- https://www.nhs.uk/conditions/head-lice-and-nits/
- https://medlineplus.gov/headlice.html
- https://www.nhs.uk/conditions/pubic-lice/
- https://www.cdc.gov/lice/about/body-lice.html

## measles (`measles`)
- https://www.nhs.uk/conditions/measles/
- https://www.who.int/news-room/fact-sheets/detail/measles
- https://www.who.int/india/news/item/11-07-2017-india-launches-one-of-the-world-s-largest-vaccination-campaigns-against-measles-and-rubella-syndrome-with-who-support

## meningitis or brain fever (`meningitis`)
- https://www.nhs.uk/conditions/meningitis/
- https://www.nhs.uk/conditions/encephalitis/
- https://www.who.int/news-room/fact-sheets/detail/meningitis

## pain all over the body for a long time (`widespread-pain`)
- https://www.nhs.uk/conditions/fibromyalgia/
- https://medlineplus.gov/fibromyalgia.html
- https://medlineplus.gov/ency/article/003178.htm
- https://medlineplus.gov/ency/article/000353.htm
- https://www.nhs.uk/conditions/vitamins-and-minerals/vitamin-d/

## pain between the private parts and the anus, or a prostate infection (`prostatitis`)
- https://www.nhs.uk/conditions/prostatitis/
- https://medlineplus.gov/ency/article/000519.htm

## pain during or after sex (`pain-during-sex`)
- https://www.brook.org.uk/your-life/painful-sex/
- https://collingwoodsurgery.nhs.uk/new-york/common-questions/sexual-healthwhy-does-sex-hurt
- https://www.nhs.uk/conditions/vaginismus/
- https://medlineplus.gov/ency/article/003166.htm
- https://medlineplus.gov/ency/article/000044.htm

## pain in the arm or elbow (`elbow-arm-pain`)
- https://www.nhs.uk/symptoms/elbow-and-arm-pain/
- https://www.nhs.uk/conditions/tennis-elbow/
- https://www.nhs.uk/conditions/heart-attack/symptoms/

## pain in the buttock or thigh (`buttock-thigh-pain`)
- https://www.nhs.uk/conditions/sciatica/
- https://medlineplus.gov/ency/patientinstructions/000776.htm
- https://medlineplus.gov/ency/patientinstructions/000551.htm
- https://www.nhs.uk/conditions/deep-vein-thrombosis-dvt/

## pain in the calf (`calf-pain`)
- https://www.nhs.uk/conditions/deep-vein-thrombosis-dvt/
- https://www.nhs.uk/conditions/leg-cramps/
- https://www.nhs.uk/conditions/peripheral-arterial-disease-pad/
- https://www.hey.nhs.uk/patient-leaflet/soft-tissue-injury-calf-strain/
- https://healthdirect.gov.au/calf-pain
- https://doi.org/10.1186/s12884-020-02924-w
- https://doi.org/10.1177/0025817217706645

## pain in the face or jaw (`face-jaw-pain`)
- https://www.nhs.uk/conditions/temporomandibular-disorder-tmd/
- https://medlineplus.gov/ency/article/003027.htm
- https://www.nhs.uk/conditions/trigeminal-neuralgia/
- https://medlineplus.gov/giantcellarteritis.html
- https://www.nhs.uk/conditions/dental-abscess/
- https://www.nhs.uk/conditions/chest-pain/

## pain in the middle of the month, between two periods (`ovulation-pain`)
- https://www.nhs.uk/conditions/ovulation-pain/

## pain in the penis or a tight foreskin (`penis-foreskin`)
- https://www.nhs.uk/conditions/phimosis/
- https://www.nhs.uk/conditions/balanitis/
- https://www.nhs.uk/conditions/priapism-painful-erections/
- https://medlineplus.gov/ency/article/003166.htm

## pain in the wrist or hand (`wrist-hand-pain`)
- https://www.nhs.uk/symptoms/hand-pain/wrist-pain/
- https://www.nhs.uk/symptoms/hand-pain/thumb-pain/
- https://www.nhs.uk/symptoms/hand-pain/pain-in-the-palm-of-the-hand/
- https://www.nhs.uk/conditions/repetitive-strain-injury-rsi/
- https://www.nhs.uk/conditions/septic-arthritis/
- https://www.nth.nhs.uk/resources/hand-therapy-de-quervains-tenosynovitis-inflammation-of-the-tendons-of-the-thumb/

## pain or sores in the nose (`nose-pain`)
- https://my.clevelandclinic.org/health/diseases/24928-nasal-vestibulitis
- https://en.wikipedia.org/wiki/Nasal_vestibulitis
- https://www.nhs.uk/conditions/broken-nose/

## pain or tiredness after an infection (`pain-after-infection`)
- https://www.who.int/news-room/fact-sheets/detail/chikungunya
- https://www.who.int/news-room/fact-sheets/detail/dengue-and-severe-dengue
- https://www.nhs.uk/conditions/covid-19/long-term-effects-of-covid-19-long-covid/
- https://www.nbt.nhs.uk/our-services/a-z-services/bristol-chronic-fatigue-syndromeme-service/post-viral-fatigue-a-guide-management

## pain that does not let you sleep (`pain-and-sleep`)
- https://leedscommunityhealthcare.nhs.uk/our-services-a-z/pain/living-a-better-life-with-pain-group/sleep/
- https://www.nhs.uk/conditions/insomnia/
- https://www.harvardhealth.org/pain/sleeping-better-when-you-have-pain
- https://www.nhs.uk/live-well/pain/10-ways-to-ease-pain/
- https://www.nhs.uk/conditions/bone-cancer/symptoms/
- https://www.nhs.uk/symptoms/chest-pain/

## pain that has lasted for months (`chronic-pain`)
- https://medlineplus.gov/chronicpain.html
- https://medlineplus.gov/pain.html
- https://www.nhs.uk/live-well/pain/10-ways-to-ease-pain/
- https://leedscommunityhealthcare.nhs.uk/our-services-a-z/pain/living-a-better-life-with-pain-group/sleep/
- https://jipmer.edu.in/Tele-MANAS

## pain while walking or on stairs (`walking-stairs-pain`)
- https://www.nhs.uk/conditions/peripheral-arterial-disease-pad/
- https://medlineplus.gov/ency/article/000452.htm
- https://www.nhs.uk/conditions/angina/
- https://www.nhs.uk/symptoms/chest-pain/
- https://medlineplus.gov/ency/article/001102.htm
- https://www.cdc.gov/diabetes/diabetes-complications/diabetes-and-your-feet.html

## pityriasis versicolor, the light or dark patches of the chest and back (`pityriasis-versicolor`)
- https://www.nhs.uk/conditions/pityriasis-versicolor/
- https://medlineplus.gov/ency/article/001465.htm
- https://www.who.int/news-room/fact-sheets/detail/leprosy
- https://www.dghs.mohfw.gov.in/nlep.php

## pneumonia (`pneumonia`)
- https://www.nhs.uk/conditions/pneumonia/
- https://www.who.int/news-room/fact-sheets/detail/pneumonia
- https://medlineplus.gov/ency/article/000145.htm

## psoriasis (`psoriasis`)
- https://www.nhs.uk/conditions/psoriasis/

## rat fever, also called leptospirosis (`leptospirosis`)
- https://www.nhs.uk/conditions/leptospirosis/
- https://www.cdc.gov/leptospirosis/about/index.html
- https://www.cdc.gov/leptospirosis/hcp/clinical-overview/index.html
- https://medicalguidelines.msf.org/en/viewport/CG/english/leptospirosis-16689941.html
- https://en.vikaspedia.in/viewcontent/health/diseases/infectious-diseases/leprospirosis?lgn=en

## rib pain or pain when breathing in (`rib-breathing-pain`)
- https://www.nhs.uk/conditions/broken-or-bruised-ribs/
- https://www.nhs.uk/conditions/costochondritis/
- https://www.nhs.uk/conditions/pleurisy/
- https://www.nhs.uk/conditions/pulmonary-embolism/
- https://www.nhs.uk/conditions/chest-pain/
- https://medlineplus.gov/ency/article/003079.htm

## rosacea, a face that keeps turning red (`rosacea`)
- https://www.nhs.uk/conditions/rosacea/

## scabies (`scabies`)
- https://www.nhs.uk/conditions/scabies/
- https://www.who.int/news-room/fact-sheets/detail/scabies
- https://en.wikipedia.org/wiki/Scabies

## seborrhoeic dermatitis, the greasy flakes of the scalp and face (`seborrhoeic-dermatitis`)
- https://medlineplus.gov/ency/article/000963.htm
- https://www.skinhealthinfo.org.uk/condition/seborrhoeic-dermatitis
- https://www.aad.org/public/diseases/a-z/seborrheic-dermatitis-overview

## sepsis, also called blood poisoning (`sepsis`)
- https://www.nhs.uk/conditions/sepsis/
- https://www.who.int/news-room/fact-sheets/detail/sepsis
- https://www.cdc.gov/sepsis/about/index.html
- https://sepsistrust.org/about-sepsis/

## shaking hands (`tremor`)
- https://www.nhs.uk/symptoms/tremor-or-shaking-hands/
- https://medlineplus.gov/ency/article/003192.htm
- https://www.nhs.uk/conditions/parkinsons-disease/
- https://www.nhs.uk/conditions/overactive-thyroid-hyperthyroidism/
- https://www.nhs.uk/conditions/low-blood-sugar-hypoglycaemia/
- https://www.nhs.uk/conditions/stroke/symptoms/

## shin pain (`shin-pain`)
- https://www.nhs.uk/conditions/shin-splints/
- https://medlineplus.gov/ency/patientinstructions/000654.htm
- https://www.nhs.uk/conditions/compartment-syndrome/

## shingles (`shingles`)
- https://www.nhs.uk/conditions/shingles/
- https://www.cdc.gov/shingles/about/index.html

## smoke, dust and bad air (`air-pollution`)
- https://ncdc.mohfw.gov.in/uploads/pdf/air7.pdf
- https://health.delhi.gov.in/sites/default/files/Health/circulars-orders/103.pdf
- https://www.who.int/news-room/fact-sheets/detail/household-air-pollution-and-health
- https://www.cdc.gov/wildfires/risk-factors/index.html
- https://www.cdc.gov/wildfires/safety/how-to-safely-stay-safe-during-a-wildfire.html

## snoring (`snoring`)
- https://www.nhs.uk/conditions/snoring/
- https://www.nhs.uk/conditions/sleep-apnoea/
- https://medlineplus.gov/ency/article/000811.htm
- https://medlineplus.gov/ency/article/007660.htm

## something in the eye (`something-in-eye`)
- https://www.nhs.uk/conditions/eye-injuries/
- https://medlineplus.gov/ency/article/000054.htm
- https://www.nationwidechildrens.org/conditions/health-library/first-aid-for-the-eyes
- https://www.lvpei.org/news/acute-ocular-burns/

## sore muscles after exercise or hard work (`muscle-soreness`)
- https://my.clevelandclinic.org/health/diseases/delayed-onset-muscle-soreness
- https://medlineplus.gov/ency/article/003178.htm
- https://medlineplus.gov/ency/article/000473.htm
- https://www.cdc.gov/niosh/rhabdo/about/index.html
- https://www.nhs.uk/symptoms/chest-pain/

## sore nipples or a breast infection while feeding a baby (`nipple-breast-infection`)
- https://www.nhs.uk/conditions/mastitis/
- https://www.nhs.uk/conditions/breast-abscess/
- https://www.nhs.uk/baby/breastfeeding-and-bottle-feeding/breastfeeding-problems/sore-nipples/
- https://www.nhs.uk/symptoms/breast-pain/

## sores or blisters on the private parts (`genital-sores`)
- https://www.nhs.uk/conditions/genital-herpes/
- https://www.nhs.uk/conditions/syphilis/
- https://naco.mohfw.gov.in/division/sti-rti-services/
- https://naco.mohfw.gov.in/files/STI%20Operational%20Guidelines_Oct%202007_0.pdf

## stomach pain that comes with eating or on an empty stomach (`pain-and-food`)
- https://www.nhs.uk/conditions/stomach-ulcer/
- https://www.niddk.nih.gov/health-information/digestive-diseases/peptic-ulcers-stomach-ulcers/symptoms-causes
- https://medlineplus.gov/ency/article/000206.htm
- https://www.niddk.nih.gov/health-information/digestive-diseases/gallstones/symptoms-causes

## swollen hands (`swollen-hands`)
- https://www.nhs.uk/conditions/swollen-arms-and-hands-oedema/
- https://www.nhs.uk/symptoms/hand-pain/wrist-pain/
- https://www.nhs.uk/conditions/pre-eclampsia/
- https://www.nhs.uk/conditions/angioedema/
- https://www.nhs.uk/conditions/cellulitis/

## tailbone pain (`tailbone-pain`)
- https://www.nhs.uk/conditions/tailbone-coccyx-pain/
- https://medlineplus.gov/ency/patientinstructions/000573.htm
- https://www.nhs.uk/conditions/pilonidal-sinus/

## the difference between a virus and bacteria (`virus-or-bacteria`)
- https://medlineplus.gov/infectiousdiseases.html
- https://medlineplus.gov/antibiotics.html
- https://www.who.int/news-room/fact-sheets/detail/antimicrobial-resistance
- https://www.nhs.uk/conditions/antibiotics/

## the difference between an allergy, an intolerance and a side effect (`allergy-or-intolerance`)
- https://www.nhs.uk/conditions/food-intolerance/
- https://medlineplus.gov/ency/article/000817.htm
- https://medlineplus.gov/ency/article/000819.htm
- https://medlineplus.gov/allergy.html

## the different kinds of allergy (`allergy-kinds`)
- https://medlineplus.gov/allergy.html
- https://www.nhs.uk/conditions/allergies/
- https://www.nhs.uk/conditions/insect-bites-and-stings/
- https://medlineplus.gov/latexallergy.html
- https://www.nhs.uk/conditions/allergic-rhinitis/
- https://www.nhs.uk/conditions/contact-dermatitis/causes/

## the kinds of pain (`kinds-of-pain`)
- https://medlineplus.gov/pain.html
- https://magazine.medlineplus.gov/article/ouch-that-hurts-the-science-of-pain
- https://www.cancer.gov/about-cancer/treatment/side-effects/pain/pain-pdq
- https://www.mskcc.org/cancer-care/patient-education/video/how-describe-your-cancer-pain
- https://www.nhs.uk/conditions/peripheral-neuropathy/
- https://medlineplus.gov/ency/article/000195.htm

## the wound after a caesarean (`caesarean-wound`)
- https://www.nhs.uk/tests-and-treatments/caesarean-section/recovery/

## toe pain (`toe-pain`)
- https://www.nhs.uk/symptoms/foot-pain/toe-pain/
- https://www.nhs.uk/conditions/bunions/
- https://www.nhs.uk/conditions/broken-toe/
- https://medlineplus.gov/ency/article/001102.htm
- https://www.cdc.gov/diabetes/diabetes-complications/diabetes-and-your-feet.html

## too much sweating (`sweating`)
- https://www.nhs.uk/conditions/excessive-sweating-hyperhidrosis/
- https://www.nhs.uk/symptoms/night-sweats/
- https://medlineplus.gov/ency/article/003218.htm
- https://www.who.int/news-room/fact-sheets/detail/tuberculosis
- https://www.nhs.uk/conditions/low-blood-sugar-hypoglycaemia/
- https://www.nhs.uk/conditions/heart-attack/symptoms/
- https://medlineplus.gov/ency/article/000195.htm

## trouble passing urine, or no urine coming (`cannot-pass-urine`)
- https://www.niddk.nih.gov/health-information/urologic-diseases/urinary-retention/symptoms-causes
- https://www.niddk.nih.gov/health-information/urologic-diseases/urinary-retention/treatment
- https://www.nhs.uk/conditions/back-pain/

## vitiligo, white patches on the skin (`vitiligo`)
- https://www.nhs.uk/conditions/vitiligo/
- https://medlineplus.gov/ency/article/000831.htm
- https://www.who.int/news-room/fact-sheets/detail/leprosy
- https://www.dghs.mohfw.gov.in/nlep.php
- https://www.1mg.com/articles/debunking-vitiligo-myths-a-rare-skin-condition

## warts or small pearly bumps (`warts-molluscum`)
- https://www.nhs.uk/conditions/warts-and-verrucas/
- https://www.nhs.uk/conditions/molluscum-contagiosum/

## weak legs (`leg-weakness`)
- https://medlineplus.gov/ency/article/003174.htm
- https://medlineplus.gov/ency/article/000684.htm
- https://www.who.int/news-room/fact-sheets/detail/guillain-barr%C3%A9-syndrome
- https://medlineplus.gov/ency/article/000376.htm
- https://www.nhs.uk/conditions/vitamin-b12-or-folate-deficiency-anaemia/
- https://www.nhs.uk/conditions/falls/prevention/
- https://www.nhs.uk/conditions/sciatica/
- https://www.nhs.uk/conditions/stroke/symptoms/

## which rash is dangerous (`rash-warning`)
- https://www.nhs.uk/conditions/rashes-babies-and-children/
- https://www.nhs.uk/conditions/meningitis/symptoms/
- https://www.nhs.uk/conditions/stevens-johnson-syndrome/
- https://www.aad.org/public/everyday-care/itchy-skin/rash/rash-101

## worms in the stomach (`stomach-worms`)
- https://www.nhs.uk/conditions/threadworms/
- https://www.who.int/news-room/fact-sheets/detail/soil-transmitted-helminth-infections
- https://nhm.gov.in/images/pdf/NDD/FAQ/FAQ_for_NDD-FrontlineWorkers_Eng.pdf
- https://nhm.gov.in/images/pdf/NDD_Aug_2018/IEC_Material/English/Community_Handbill/Detailed_Handbill/Community_Handbill_Detailed.pdf

## worms that enter the skin (`skin-worms`)
- https://www.cdc.gov/zoonotic-hookworm/about/index.html
- https://medlineplus.gov/ency/article/000629.htm
- https://www.cdc.gov/myiasis/about/index.html

## Warning signs told in two sentences (`signs.ts`, 11 Dec, after noon)
Read again for these texts. Where Sara is stricter than the page, it says so.
- Animal bites, 15 minutes of soap and water, vaccine at once: https://www.who.int/news-room/fact-sheets/detail/rabies
- Nosebleed, 10 to 15 minutes, lean forward: https://www.nhs.uk/conditions/nosebleed/
- Broken leg, arm (no weight on it, do not raise the leg, no food or drink): https://www.nhs.uk/conditions/broken-leg/ , https://www.nhs.uk/conditions/broken-arm-or-wrist/
- Severe dengue, no ibuprofen or aspirin: https://www.who.int/news-room/fact-sheets/detail/dengue-and-severe-dengue
- Kidney stones, urine infection: https://www.nhs.uk/conditions/kidney-stones/ , https://www.nhs.uk/conditions/urinary-tract-infections-utis/
  (Sara is stricter: strong pain with vomiting, or fever with a racing heart, is "hospital now"; the NHS says urgent doctor's appointment.)
- Low sugar, awake or not: https://www.nhs.uk/conditions/low-blood-sugar-hypoglycaemia/
- Shadow or curtain in one eye: https://www.nhs.uk/conditions/detached-retina-retinal-detachment/ (Sara is stricter: hospital now.)
- Sudden swelling, place not said: https://www.nhs.uk/conditions/anaphylaxis/ , https://www.nhs.uk/conditions/deep-vein-thrombosis-dvt/ ,
  https://www.nhs.uk/pregnancy/related-conditions/common-symptoms/swollen-ankles-feet-and-fingers/ (Sara is stricter for one swollen, painful leg: hospital now; the NHS says urgent doctor's appointment, and 999 with breathlessness or chest pain.)
- A red breast without breastfeeding: https://www.nhs.uk/conditions/mastitis/ (the NHS says see a doctor, without a time; Sara says in a day or two.)

## Spoken numbers: sugar, blood pressure, oxygen, pulse (`health/numbers.ts`, 11 Dec, 14:00)
- Sugar with diabetes (80 to 130 before a meal, below 180 one to two hours after its start; goals can differ for each person): https://diabetes.org/living-with-diabetes/treatment-care/checking-your-blood-sugar
- Sugar without diabetes (fasting 99 or below normal, 126 or more diabetes; two hours later 140 or below normal, 200 or more diabetes; any time 200 or more): https://www.cdc.gov/diabetes/diabetes-testing/index.html
  (the CDC's two hours are after the sugar drink of the test; Sara uses them for a meal.)
- Sugar in pregnancy (95 before a meal, 120 two hours after it): https://diabetes.org/living-with-diabetes/pregnancy/gestational-diabetes/how-to-treat-gestational-diabetes
- What to do with a high sugar, and when it is an emergency: https://www.nhs.uk/conditions/high-blood-sugar-hyperglycaemia/
- Blood pressure (140/90 on two days is high; below 130/80 with diabetes, heart or kidney disease; 180/120 with signs: help at once): https://www.who.int/news-room/fact-sheets/detail/hypertension
  and https://www.heart.org/en/health-topics/high-blood-pressure/understanding-blood-pressure-readings (stricter than Sara: from 130/80 it already calls it high; Sara says "a little above normal").
- Pulse at rest 60 to 100, lower in sleep, in fit people and with some medicines: https://www.heart.org/en/health-topics/high-blood-pressure/the-facts-about-high-blood-pressure/all-about-heart-rate-pulse
- Oxygen 95 to 100, 92 or lower call a doctor, nail polish and movement disturb: https://my.clevelandclinic.org/health/diagnostics/22447-blood-oxygen-level
  (**please check:** for 93 and 94 no official page was found; Sara says measure again, and if it stays under 95, doctor today.)
- **For the doctor:** are "never extra", "measure again before the next meal" and the limit of 200 for the warning signs right for people on insulin?

## Lines by illness from the profile (`person.ts`, 11 Dec, 16:00)
- Fever during chemotherapy: from 100.4 °F (38 °C) call the doctor at once, "a medical emergency": https://www.cdc.gov/cancer-preventing-infections/patients/fever.html
- Dialysis: most people must limit what they drink, the care team sets the amount: https://www.kidney.org/kidney-topics/fluid-overload-dialysis-patient (read only in part)
- Heart failure, swelling and breathlessness, when to get help: https://www.nhs.uk/conditions/heart-failure/living-with/ (**please check:** the page names no limit for drinking; Sara says "only the amount your doctor gave you". Breathless when lying flat is urgent there; Sara starts the emergency steps.)
- Weak, dizzy, sweating, shaking, hungry can be low sugar; below 4 mmol/l (about 70); something sugary first, check again after 10 to 15 minutes: https://www.nhs.uk/conditions/low-blood-sugar-hypoglycaemia/
- Stroke, weakness or numbness on one side, call at once also when it went away or began in the last 24 hours: https://www.nhs.uk/conditions/stroke/symptoms/
- **For the doctor:** is "doctor today" right for weakness with heart or kidney disease? Is "have something sweet now" right for somebody with diabetes who sweats, shakes or is very hungry and has no meter?
