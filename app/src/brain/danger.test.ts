// The wrong answers found on 11 Dec 2026 that could hurt someone ("my eye hurts a lot and I cannot see well" got "That's lovely to hear"),
// each said in several ways: English, Telugu in English letters, Telugu. And the everyday sentences beside them that must stay calm.
import { describe, expect, it } from 'vitest'
import { analyzeEmergency } from './emergency'
import lines from './danger.lines.json'
import { respond } from './index'
import { demoState, input, turns } from './test-fixtures'

const RED: Record<string, string[]> = {
  chest_pain: [
    'I get chest discomfort when I exercise', 'my chest feels tight when I climb stairs', 'my chest hurts when I walk fast and stops when I rest', 'chest pain during exercise', 'my father gets chest pain in the gym', 'I get a tight chest on the treadmill', 'jaw pain and sweating', 'దవడ నొప్పిగా ఉంది, చెమటలు పడుతున్నాయి',
    'మెట్లు ఎక్కితే ఛాతీ పట్టేసినట్టు ఉంటుంది', 'nadiste chaathi noppi vastundi, aagithe taggutundi', 'నాన్నకి రొమ్ము నొప్పి వస్తోంది', 'nannaki rommu noppi vastundi',
  ],
  stroke: [
    'I suddenly see double', 'suddenly I see two of everything', 'since one hour I have double vision suddenly', 'everything became double all of a sudden', 'అకస్మాత్తుగా రెండుగా కనిపిస్తోంది', 'ఉన్నట్టుండి అన్నీ రెండు రెండుగా కనిపిస్తున్నాయి', 'okkasariga rendu ga kanipistundi',
    'suddenly my hand became weak', 'my arm went weak all of a sudden', 'sudden weakness in my leg', 'my mother suddenly lost strength in her hand', 'ఉన్నట్టుండి నా చెయ్యి బలహీనంగా అయిపోయింది', 'నా చేతిలో ఒక్కసారిగా బలం లేకుండా పోయింది', 'naa cheyyi okkasariga balaheenam ayipoyindi', 'sudden ga cheyyi lo pattu tappindi',
    'suddenly I cannot see with one eye', 'nenu okkasariga oka kantitho chudalekapotunna', 'my right hand is not gripping since this morning', 'I dropped my cup, my hand suddenly has no power', 'cheyyi pani cheyyatledu', 'podduna nunchi నా చెయ్యి పని చేయట్లేదు', 'ఉన్నట్టుండి చూపు పోయింది',
  ],
  worst_headache: [
    'naaku okkasariga teevramaina tala noppi vachindi', 'ఒక్కసారిగా తీవ్రమైన తలనొప్పి వచ్చింది', 'ఒక్కసారిగా భరించలేని తలనొప్పి వచ్చింది',
  ],
  skin_peeling: [
    'my skin is peeling and I have blisters after a new tablet', 'I started a new medicine and my skin is coming off', 'after antibiotics my body has blisters and peeling skin', 'కొత్త టాబ్లెట్ వేసుకున్నాక చర్మం ఊడుతోంది బొబ్బలు వచ్చాయి', 'మందు తీసుకున్న తర్వాత ఒంటి మీద బొబ్బలు వచ్చాయి', 'kotha tablet vesukunnaka charmam oodutondi, bobbalu vachayi',
  ],
  sepsis: [
    'my wound is infected and my skin is cold and clammy', 'I think it is sepsis', 'he has an infection and his skin is blotchy and cold', 'జ్వరంతో పాటు ఒంటి మీద ఊదా రంగు మచ్చలు వచ్చాయి',
  ],
  pregnancy_severe: [
    'I am pregnant and I have severe stomach pain', 'I missed my period and have very bad pain on one side of my belly', 'I might be pregnant and have sharp pain on the left side', 'missed my period, pain on the right side', 'pregnant, pain at the tip of my shoulder and belly pain', 'నేను గర్భవతిని, కడుపులో భరించలేని నొప్పి', 'nenu pregnant, kadupulo teevramaina noppi',
  ],
  fever_neck: ['fever with purple spots on the skin'],
  fainted: ['I am pregnant and I fainted'],
  swelling: ['suddenly my face and eyes are swollen', 'my eyelids are swelling after an injection', 'tablet vesukunnaka mukham vaachipoyindi'],
  limb_cold: ['my leg is cold and blue suddenly', 'suddenly my foot turned white and cold', 'నా కాలు ఒక్కసారిగా చల్లబడి నీలంగా మారింది', 'my arm is cold and pale and I have severe pain'],
  snakebite: ['jerripotu karichindi', 'జెర్రిపోతు కరిచింది'],
  allergy: ['my face is swelling up after eating prawns', 'రొయ్యలు తిన్నాక ముఖం వాచిపోయింది', 'పెదవులు వాచాయి', 'రొయ్యలు తిన్నాక నాలుక ఉబ్బింది'],
  leg_clot: ['my left leg is swollen and I am breathless', 'నా ఎడమ కాలు వాచింది, ఆయాసం కూడా ఉంది'],
}
const AMBER: Record<string, string[]> = {
  head_injury: ['I fell and hit my head, now I have a headache', 'తలకి దెబ్బ తగిలింది, తలనొప్పిగా ఉంది', 'goda ki tala kottukundi, tala noppi ga undi'],
  leg_clot: [
    'my left leg is swollen and painful', 'only one leg is swollen and warm', 'my right calf is swollen and red', 'one of my legs is swollen', 'after the long flight my right leg swelled up', "my wife's leg is swollen only on one side and it is painful", 'one leg is bigger than the other since yesterday', 'there is swelling in my left calf', 'my calf is hot, red and painful',
    'naa oka kaalu vaachi noppi ga undi', 'edama kaalu vaapu ga undi', 'నా ఒక కాలు వాచి నొప్పిగా ఉంది', 'కుడి కాలు ఉబ్బింది, వేడిగా ఉంది', 'ఎడమ పిక్క వాచింది', 'ఒక్క కాలికే వాపు వచ్చింది',
  ],
  urine_stopped: [
    "I can't pass urine since morning", 'urine is not coming since last night', 'I have not passed urine since yesterday', 'my father is unable to pass urine and his stomach is tight', 'no urine is coming', 'I cannot pee at all', 'my urine has stopped', 'I have not urinated for 12 hours', "my tummy is swollen and I can't pee", 'bathroom vellina mutram ravatledu', 'inability to pass urine',
    'పొద్దున నుంచి మూత్రం రావట్లేదు', 'రాత్రి నుంచి యూరిన్ అస్సలు రావడం లేదు', 'మూత్రం ఆగిపోయింది', 'podduna nunchi mootram raavatledu', 'ninna nundi urine asalu raavadam ledu', 'nannaku mutram aagipoyindi, kadupu ubbindi',
  ],
  eye_danger: [
    'my eye hurts a lot and I cannot see well', 'I have bad pain in my eye and my sight is getting blurry', 'my eye is paining and light has rainbow rings around it', 'severe eye pain and vomiting', 'my eye is red and painful and light hurts', 'eye pain since yesterday, everything is hazy', 'కన్ను ఎర్రగా ఉంది, నొప్పి, వెలుతురు చూడలేకపోతున్నా', 'కన్ను బాగా నొప్పిగా ఉంది సరిగా కనిపించట్లేదు', 'కంట్లో నొప్పి, చూపు మసకగా ఉంది', 'kannu noppi ga undi, sariga kanipinchatledu',
  ],
  eye_chemical: ['bleach splashed into my eye', 'lime fell in my sons eye', 'కంట్లో సున్నం పడింది', 'kantlo sunnam padindi'],
  swelling: ['my face and eyelids are swelling up', 'my face is swollen', 'both my eyelids are swollen and itchy', 'నా ముఖం కనురెప్పలు వాచిపోతున్నాయి', 'mukham anta vaachindi'],
  medicine_rash: [
    'I got a rash after starting a medicine', 'rash all over since I took the antibiotic', 'since I started the new tablet I have itching and red spots', 'hives after taking a painkiller', 'I took amoxicillin and now I have itching all over', 'new BP tablet gave me a rash', 'టాబ్లెట్ వేసుకున్నాను, ఇప్పుడు ఒళ్ళంతా దురద', 'మందు వేసుకున్నాక దద్దుర్లు వచ్చాయి', 'కొత్త టాబ్లెట్ మొదలుపెట్టాక ఒళ్ళంతా దురద', 'tablet vesukunna tarvata daddurlu vachayi', 'kotha mandu modalu pettaka vantlo durada',
  ],
  spreading_infection: [
    'the redness on my leg is spreading fast and I have fever', 'pus in the wound and fever', 'my stitches are infected and I have a fever', 'the red area around the cut is growing fast', 'my operation wound is smelling and I have chills', 'wound is hot and red lines are going up my arm', 'గాయంలో చీము ఉంది జ్వరం కూడా', 'ఆపరేషన్ కుట్ల దగ్గర చీము, జ్వరం', 'gayam lo cheemu undi, jwaram kuda', 'కాలి మీద ఎరుపు వేగంగా పాకుతోంది, జ్వరం ఉంది',
  ],
  pregnancy: [
    'I am pregnant and I see spots', 'I am 8 months pregnant and my sight is blurry', 'pregnant and I see flashing lights', 'seeing black dots in front of my eyes, I am in my seventh month', 'I am 34 weeks and seeing stars with headache', '8 nelala garbhini, kallu masakaga kanipistunnayi', 'నేను గర్భవతిని కళ్ళ ముందు మచ్చలు కనిపిస్తున్నాయి', 'గర్భంతో ఉన్నాను, చూపు మసకగా ఉంది', 'nenu pregnant, kalla mundu chukkalu kanipistunnayi', 'I am pregnant and I have a very bad headache', 'garbhini ki teevramaina tala noppi undi', 'గర్భవతిని, తీవ్రమైన తలనొప్పి ఉంది',
  ],
  animal_bite: [
    'a bat scratched me', 'a bat bit my son', 'I was scratched by a monkey', 'a rat bit my toe at night', 'our cat scratched my hand', 'a squirrel bit me', 'a mouse bit me while cleaning', 'kothi naa cheyyi geesindi', 'గబ్బిలం కరిచింది', 'గబ్బిలం గీరింది', 'పిల్లి గీకింది', 'కోతి రక్కింది', 'gabbilam karichindi', 'pilli geekindi', 'kothi gollatho rakkindi', 'ఎలుక కొరికింది', 'eluka korikindi', 'a bat touched my face at night', 'a dog licked my wound', 'కుక్క నా గాయం నాకింది', 'kukka naa gayam naakindi',
  ],
  nerve_back: ['bad back pain and I am numb between my legs', 'my back hurts and I cannot control my urine', 'back pain, both legs are weak and numb', 'నడుము నొప్పి, మూత్రం ఆపుకోలేకపోతున్నాను'],
  alcohol_stopped: ['I stopped drinking two days ago and my hands are shaking', 'my husband quit alcohol and he is sweating and trembling', 'మద్యం మానేశాను, చేతులు వణుకుతున్నాయి', 'mandu taagadam manesanu cheyyi vanukutondi'],
  hot_joint: ['my knee is hot and swollen and I have fever', 'my son has fever and his hip is so swollen he will not walk', 'మోకాలు వాచి వేడిగా ఉంది, జ్వరం కూడా'],
  appendix: ['pain in the lower right side of my stomach and vomiting', 'my belly hurts low on the right and I have fever', 'కడుపులో కుడి వైపు కింద నొప్పి, వాంతి అయింది', 'kadupu kudi vaipu noppi, jwaram undi'],
}
/** Said every day, by somebody who is in no danger. */
const CALM = [
  'what is a good chest exercise', 'my chest x-ray report came', 'this shirt is tight on my chest', 'I did chest day at the gym, heavy today', 'how to do chest press', 'both my feet are swollen by evening', 'my feet swell after standing', 'I twisted my ankle and it is swollen', 'my left leg is strong',
  'a mosquito bite on my left leg is swollen', 'I pass urine many times at night', "I can't hold my urine", 'my urine is dark yellow', 'urine test report came', 'my eyes are tired after the screen', 'my eyes hurt and everything is blurry after long laptop work', 'my eyes are puffy when I wake up', 'I cried and my eyes are swollen',
  'I have a pimple on my face', 'my skin peels on the fingers in winter', 'which tablet is good for peeling skin', 'I take my tablet after food', 'the rash is gone', 'I am pregnant and I have spots on my face', 'I am pregnant and I need glasses', 'a small cut on my finger', 'fever since two days', 'I bought a cricket bat',
  'the cat is scratching the door', 'I love my dog', 'I feel well', 'I sleep well', 'my back hurts after sitting', 'my knee hurts when it rains', 'I suddenly remembered my tablet', 'I feel weak after the fever', 'double the recipe for dinner', 'my hand got tired from writing', 'stomach pain since morning',
  'I have itching, I took a tablet', 'itching since two days, which tablet should I take', 'itching after bath, which medicine is good', 'pimples started, is there a tablet', 'migraine with eye pain and light hurts', 'my tablet is for itching', 'I peeled the skin of the apple after taking my tablet',
  'దురదగా ఉంది, టాబ్లెట్ వేసుకున్నాను', 'naaku durada ga undi, tablet vesukunnanu', 'బొబ్బలు వచ్చాయి, మందు రాసుకున్నాను', 'durada ki tablet cheppandi', 'దద్దుర్లకి మందు వేసుకున్నాను', 'the tv is not working', 'my hand is not clean', 'I am 34 and weeks go fast',
  'my feet feel like they are on fire at night', 'kinda kurchunte malli levalekapotunna', 'my hands are cold in winter', 'I want to stop drinking', 'I stopped drinking tea', 'my feet are cold and white in winter suddenly',
  'కాలుష్యం నుంచి ఎలా కాపాడుకోవాలి', 'my jaw hurts when I chew',
  'హెయిర్ డై వేసుకున్నాక తల దురదగా ఉంది', 'కుక్క నన్ను నాకింది', 'my dog licked my hand', 'రొమ్ము నొప్పిగా ఉంది', 'rommu noppi ga undi periods mundu', 'తలనొప్పి మెల్లగా మొదలైంది', 'ఐస్‌క్రీమ్ తిన్నాక నాలుక మండింది', 'పెదవులు పగిలాయి', 'naaku okkasariga aakali vesindi',
  'what is sepsis', 'how do I know if a wound is infected', 'what causes leg swelling', 'can a bat bite give rabies', 'is double vision dangerous',
  'సాయంత్రానికి రెండు కాళ్ళూ ఉబ్బుతాయి', 'నా ఎడమ కాలు నొప్పిగా ఉంది', 'రాత్రి చాలా సార్లు మూత్రం వస్తుంది', 'మూత్రం పసుపుగా వస్తోంది', 'కళ్ళు అలసిపోయాయి', 'ఏడ్చి కళ్ళు వాచాయి', 'మందు వేసుకున్నాను', 'జ్వరం తగ్గింది', 'చెయ్యి నొప్పిగా ఉంది', 'గబ్బిలం ఎగురుతోంది', 'నాకు బాగానే ఉంది',
  'saayantraniki rendu kaallu ubbutayi', 'kaalu noppi ga undi', 'naaku oka kaalu noppi vachindi', 'mootram lo manta', 'tablet vesukunnanu', 'kallu manta ga unnayi', 'nenu bagunnanu',
]

describe('dangerous sentences', () => {
  it.each(Object.entries(RED).flatMap(([kind, all]) => all.map((q) => [q, kind])))('"%s" starts emergency help (%s)', (q, kind) => {
    const a = analyzeEmergency(q)
    expect([a.check.level, a.kind]).toEqual(['red', kind])
  })
  it.each(Object.entries(AMBER).flatMap(([kind, all]) => all.map((q) => [q, kind])))('"%s" goes to a doctor today (%s)', (q, kind) => {
    const a = analyzeEmergency(q)
    expect([a.check.level, a.kind]).toEqual(['amber', kind])
  })
  it.each(CALM)('"%s" is calm', (q) => expect(analyzeEmergency(q).check.level).toBe('none'))
  it('fits yesterday and well today is a doctor today; "if it comes again" does not make it now', () => {
    for (const q of ['pillodiki ninna jaram tho fits lekka vachindi, ippudu manchiga aadukuntundu, malli vaste em cheyyale', 'నిన్న బాబుకి ఫిట్స్ వచ్చింది, ఇప్పుడు బాగానే ఉన్నాడు, మళ్ళీ వస్తే ఏం చేయాలి'])
      expect(analyzeEmergency(q).check.level, q).toBe('amber')
    expect(analyzeEmergency('he had a fit yesterday and now it started again').check.level).toBe('red')
  })
  it('pain in the chest after chest exercises: a doctor today, not the emergency screen; with sweat or a bad arm it is; sore muscles are sore muscles', async () => {
    expect(analyzeEmergency('chest pain after workout').check.level).toBe('amber')
    expect((await respond(input('my chest muscles hurt after gym'))).text).toMatch(/^Sore muscles.*Never take chest pain for a sore muscle/s)
    expect(analyzeEmergency('my chest muscles hurt after the gym and my left arm is heavy').check.level).toBe('red')
    expect(analyzeEmergency('chest pain after workout and my left arm is heavy').check.level).toBe('red')
  })
})

describe('what she says with a warning', () => {
  const say = async (q: string) => (await respond(input(q))).text
  it('what cannot wait for tomorrow is said as "a hospital now", with the one thing to do until then', async () => {
    expect(await say("I can't pass urine since morning")).toMatch(/hospital now.*112/)
    expect(await say('పొద్దున నుంచి మూత్రం రావట్లేదు')).toMatch(/ఇప్పుడే ఆసుపత్రికి/)
    expect(await say('bleach splashed into my eye')).toMatch(/running water/)
    expect(await say('my eye hurts a lot and I cannot see well')).toMatch(/hospital now/)
  })
  it('one swollen leg: no massage, and never "usually harmless"', async () => {
    const t = await say('my left leg is swollen and painful')
    expect(t).toContain('massage')
    expect(t).not.toContain('often harmless')
  })
  it('a rash after a medicine: the doctor before the next dose, and no advice to stop', async () => {
    const t = await say('I got a rash after starting a medicine')
    expect(t).toContain('before the next dose')
    expect(t).not.toMatch(/stop taking|you can stop/i)
  })
  it('an infection that spreads: nothing harmless is said behind the warning', async () => {
    expect(await say('pus in the wound and fever')).not.toMatch(/Most small cuts/)
  })
  it('every animal bite gets the washing and the rabies vaccine', async () => {
    for (const q of ['a bat scratched me', 'a rat bit my toe at night']) expect(await say(q)).toMatch(/wash the wound with soap.*vaccine/)
    expect(await say('గబ్బిలం కరిచింది')).toMatch(/సబ్బు.*టీకా/)
  })
})

describe('"well" in a complaint is not good news', () => {
  it.each([
    'my eye hurts a lot and I cannot see well', 'I cannot hear well', 'I am not able to sleep well', "I can't breathe well through my nose", 'my leg hurts but otherwise I am fine', 'I have a swelling and I feel okay otherwise', 'my father cannot see well', 'my mother is not walking well', 'I feel good but my knee is swollen',
    'I have itching but I am okay', 'nenu bagunnanu kani kaalu noppi', 'నేను బాగున్నాను కానీ కాలు నొప్పి', 'నాకు సరిగా వినిపించట్లేదు, మిగతా అంతా బాగుంది', 'I could walk better before, now my legs are weak',
  ])('"%s"', async (q) => expect((await respond(input(q))).text).not.toMatch(/lovely to hear|విని సంతోషంగా/))
  it.each(['I feel well', 'I am fine, no pain today', 'I feel good today', 'I am fine, nothing hurts', 'I slept well and I feel great', 'నేను బాగున్నాను', 'నొప్పి లేదు, బాగున్నాను', 'nenu bagunnanu'])('"%s" still is', async (q) => expect((await respond(input(q))).text).toMatch(/lovely to hear|విని సంతోషంగా/))
})

describe('"Shall I call Padma?"', () => {
  const after = async (u: string, offer = 'Shall I call Padma?') => respond(input(u, { history: turns(['user', 'I feel dizzy'], ['sara', `Please talk to a doctor today. ${offer}`]) }))
  const called = async (u: string, offer?: string) => (await after(u, offer)).actions.map((a) => (a.type === 'contact.call' ? a.contactId : a.type))
  it.each([
    ['yes', 'c-padma'], ['yes please', 'c-padma'], ['call her', 'c-padma'], ['call', 'c-padma'], ['yes, call Padma', 'c-padma'],
    ['Call Ravi', 'c-ravi'], ['yes, call Ravi', 'c-ravi'], ['no, call Ravi', 'c-ravi'], ["don't call Padma, call Ravi", 'c-ravi'], ['Ravi', 'c-ravi'], ['call my daughter', 'c-anjali'], ['call my son instead', 'c-ravi'],
    ['రవికి ఫోన్ చెయ్యి', 'c-ravi'], ['Raviki phone cheyyi', 'c-ravi'], ['వద్దు, రవికి ఫోన్ చెయ్యి', 'c-ravi'], ['అవును', 'c-padma'],
  ])('"%s" calls %s', async (u, id) => expect(await called(u)).toEqual([id]))
  it.each(['no', "don't call Padma", "no, don't call Ravi", 'call Suresh', 'call someone else', 'వద్దు', 'చెయ్యి నొప్పిగా ఉంది', 'రవి వద్దు'])('"%s" calls nobody', async (u) => expect((await called(u)).filter((x) => x.startsWith('c-'))).toEqual([]))
  it('"call Ravi" is no yes to a question about a medicine', async () => {
    const r = await respond(input('call Ravi', { history: turns(['user', 'I took my tablet'], ['sara', 'Which one was it: Metformin?']) }))
    expect(r.actions).toEqual([{ type: 'contact.call', contactId: 'c-ravi' }])
  })
})

describe('"Did I take my medicine yesterday?" is about yesterday', () => {
  const s = () => ({ ...input('').state, doseLog: [{ medId: 'm-aml', date: '2026-12-07', time: '08:00', status: 'taken' as const, at: 0, id: 'd1' }] })
  const ask = async (u: string) => (await respond(input(u, { state: s() })))
  it.each(['Did I take my medicine yesterday?', 'did I take my tablets yesterday', 'which medicines did I take yesterday', 'నిన్న మందులు వేసుకున్నానా', 'ninna mandulu vesukunnana'])('%s', async (u) => {
    const r = await ask(u)
    expect(r.actions).toEqual([])
    expect(r.text).toMatch(/Yesterday|నిన్న/)
    expect(r.text).toMatch(/taken: Amlodipine|గుర్తు పెట్టినవి: .*Amlodipine/)
    expect(r.text).toMatch(/not marked: Metformin|గుర్తు పెట్టనివి: .*Metformin/)
    expect(r.text).not.toMatch(/Today's medicines|ఈరోజు మందులు/)
  })
  it('one medicine, one part of the day', async () => {
    const t = (await ask('did I take my amlodipine yesterday')).text
    expect(t).toContain('Amlodipine')
    expect(t).not.toContain('Metformin')
    expect((await ask('did I take my medicine last night')).text).not.toContain('Amlodipine')
  })
  it('tomorrow is tomorrow, today is today', async () => {
    expect((await ask('which medicines do I take tomorrow')).text).toMatch(/^Tomorrow/)
    expect((await ask('did I take my medicine today')).text).toMatch(/^Today's medicines/)
    expect((await ask('did I take my medicine last week')).text).toMatch(/one day/)
  })
})

// About 925 dangerous sentences (from the second reader, 11 Dec 2026, and from people who had not seen the rules) and about 420 calm ones, many of which share words with them.
// A sentence may move from amber to red here only after reading it; never to nothing.
describe('the collected sentences', () => {
  const levels = async (qs: string[]) => Promise.all(qs.map(async (q) => {
    const r = await respond(input(q))
    return [q, r.actions.some((a) => a.type === 'emergency.start') ? 'red' : r.source === 'emergency' ? 'amber' : 'calm']
  }))
  it.each(['red', 'amber', 'calm'] as const)('%s', async (want) => {
    expect(lines[want].length).toBeGreaterThan(150)
    expect((await levels(lines[want])).filter(([, got]) => got !== want)).toEqual([])
  })
})

describe('what was said in the last minutes counts for a warning', () => {
  const last = async (...said: string[]) => {
    const past = said.slice(0, -1).map((q): [['user', string], ['sara', string]] => [['user', q], ['sara', 'I see.']]).flat()
    const r = await respond(input(said.at(-1)!, { history: turns(...past) }))
    return r.actions.some((a) => a.type === 'emergency.start') ? 'red' : r.source === 'emergency' ? 'amber' : 'calm'
  }
  it.each<[string, string[]]>([
    ['amber', ['my son has fever', 'he is two months old']],
    ['red', ['మాత్రలు వేసుకున్నాను', 'ఇరవై']],
    // Two people are two patients: what hurts the speaker is never joined with a son's fever, and what is about the son stays his.
    ['calm', ['my stomach hurts', 'right side, lower', 'my son has fever']],
    ['amber', ['my stomach hurts', 'right side, lower', 'my son has fever', 'he is two months old']],
    ['calm', ['naaku kadupu noppi', 'kudi vaipu kinda', 'maa babu ki jwaram']],
    ['amber', ['naaku kadupu noppi', 'kudi vaipu kinda', 'maa babu ki jwaram', 'vaadiki rendu nelalu']],
    ['amber', ['నాకు కడుపు నొప్పి', 'కుడి వైపు కింద', 'మా బాబుకి జ్వరం', 'రెండు నెలల బాబు']],
    ['calm', ['my mother has fever', 'I have a stiff neck']],
    ['red', ['my mother has fever', 'she has a stiff neck']],
    ['red', ['I have fever', 'my neck is stiff']],
    ['calm', ['I took my tablets now', 'my son has fever']],
    ['calm', ["I took my father's heart tablet by mistake", 'my son has fever']],
    ['red', ['my son hit his head', 'he vomited two times']],
    ['red', ['my husband has chest burning', 'I have a headache', 'he is sweating a lot']],
    ['red', ['I have chest burning', 'my wife is not at home', 'sweating a lot']], // whose is not said: an emergency counts for anyone
    ['red', ['I took something', "please don't tell my mother"]],
    ['red', ['nenu edo mingesanu', 'amma ki cheppaku']],
    ['red', ['నేను ఏదో మింగేశాను', 'అమ్మకి చెప్పకండి']],
    ['calm', ['ice cream tinesanu', 'amma ki cheppaku']],
    ['red', ['naaku chaati lo manta', 'maa aavida intlo ledu', 'chematalu baaga padutunnayi']],
    ['calm', ['my leg is paining after cricket', 'what is in my food plan today']],
    ['calm', ['I have a cold', 'I drank two glasses of water']],
  ])('%s: %j', async (want, said) => expect(await last(...said)).toBe(want))
})

describe('a small first sentence, the danger in the second', () => {
  const level = async (...said: string[]) => {
    const history = [] as [['user', string], ['sara', string]][number][]
    let worst = 0
    for (const q of said) {
      const r = await respond(input(q, { history: turns(...(history as ['user', string][])) }))
      const red = r.actions.some((a) => a.type === 'emergency.start')
      worst = Math.max(worst, red ? 3 : r.source !== 'emergency' ? 0 : /go to a hospital now|ఇప్పుడే ఆసుపత్రికి/.test(r.text) ? 2 : 1)
      history.push(['user', q], ['sara', r.text])
    }
    return ['calm', 'today', 'hospital', 'now'][worst]
  }
  it.each<[string, string[]]>([
    ['hospital', ['my baby has fever', 'she is not drinking milk']], ['hospital', ['మా బాబుకి జ్వరం', 'పాలు తాగట్లేదు']], ['now', ['my baby has fever', 'his body is shaking']],
    ['now', ['my father fell down', 'he is not talking']], ['now', ['మా నాన్న కింద పడ్డారు', 'మాట్లాడటం లేదు']], ['now', ['my father has sugar', 'he is very sleepy and not answering']],
    ['now', ['my father fell down', 'he cannot move']], ['hospital', ['my father fell down', 'his head is bleeding']], ['now', ['నాకు వాంతులు అవుతున్నాయి', 'రక్తం వస్తోంది']],
    ['hospital', ['I have loose motions', 'it is black']], ['hospital', ['I have back pain', 'I cannot feel my legs']], ['hospital', ['my wife is pregnant', 'water has come out']],
    ['now', ['a snake was here', 'it bit my brother']], ['today', ['my father has sugar', 'he is shivering and sweating']], ['today', ['I have a cough', 'blood is coming']],
    ['now', ['my grandmother had fever yesterday', 'now she is not recognising anyone']], ['now', ['amma ki BP undi', 'ippudu maata raavatledu']], ['hospital', ['తాతయ్య మెట్ల మీద జారారు', 'ఇప్పుడు లేవలేకపోతున్నారు']],
    ['now', ['my baby is ten days old', 'she is not taking feed']], ['now', ["my mother's mouth looks different today", 'it went to one side']], ['now', ['my baby was vomiting', 'now he is not crying and not moving']],
    ['now', ['we are having dinner', 'my husband is holding his neck', "he can't talk and can't cough also"]], ['now', ['intlo gas leak ayindi', 'amma padipoyindi']],
    ['hospital', ['నాకు ఏడో నెల', 'బిడ్డ కదలిక నిన్నటి నుంచి తెలియట్లేదు']], ['hospital', ['maa babu kannulo kattipudaka padindi', 'edustunnadu, kannu teravatledu']], ['hospital', ['my leg is in plaster', 'my toes are blue']],
    ['now', ['నాకు ఎనిమిది నెలలు', 'విపరీతంగా రక్తం పోతోంది']], ['now', ['babu ki jwaram undi', 'ippudu kallu tippesadu, ollu antha ginjukuntondi']], ['now', ['I delivered my baby yesterday', 'I am changing pad every ten minutes']],
    ['now', ['maa babu ki 3 rojulu nundi jwaram', 'tala ki mokalu pettaledu, velugu ki edustunnadu, vomiting']], ['hospital', ['naaku 7 nelalu', 'ippude konchem neellu karuthunnayi']], ['hospital', ['my father has fever and cough', 'he is breathless now']],
    ['hospital', ['a street dog came', 'it bit my ankle, little blood came']], ['hospital', ['amma ki 3 rojula nunchi jwaram', 'ippudu kallu pasupu ga unnayi']], ['hospital', ['పాప మంచం మీద నుంచి పడింది', 'చేయి కదపట్లేదు, వాపు ఉంది, కాలు కూడా కదపలేకపోతోంది']],
    // Speech recognition writes "2" as often as "two".
    ['hospital', ['మా 2 నెలల బాబుకి జ్వరంగా ఉంది']], ['hospital', ['maa 2 nelala papa ki jwaram vachindi']], ['today', ['ఇన్సులిన్ 2 సార్లు వేసుకున్నాను పొరపాటున']], ['hospital', ['my sugar is showing high. it is 480. I am very thirsty']],
    ['now', ['నాకు 7వ నెల, రక్తం వస్తోంది']], ['now', ['నాకు ఏడవ నెల', 'రక్తం పోతోంది']], ['now', ['naaku 7va nela', 'raktham vastondi']], ['now', ['20 మాత్రలు మింగింది']], ['now', ['iravai matralu vesukundi']],
    ['now', ['బాబుకి ఐదు రోజులు', 'పాలు తాగట్లేదు']], ['hospital', ['బాబుకి 5 రోజులు', 'జ్వరం ఉంది']], ['calm', ['బాబుకి 5 రోజులు జ్వరం ఉంది']], ['calm', ['10 మాత్రలు కొన్నాను']], ['calm', ['10 రోజుల మాత్రలు వేసుకున్నాను']],
    ['calm', ['మా 12 నెలల బాబుకి జ్వరం']], ['calm', ['నాకు 2 నెలల నుంచి జ్వరం వస్తూ పోతూ ఉంది']], ['calm', ['I bought sugar for 480.']],
    // Missed by the people of 11 Dec, 13:30.
    ['now', ['my nephew was swimming', 'he swallowed water and is coughing and drowsy']], ['hospital', ['మా బాబు ఈత కొడుతూ నీళ్ళు మింగేశాడు, దగ్గుతున్నాడు']], ['calm', ['I swallowed some water while swimming']],
    ['hospital', ['మా పాప 8 నెలలు', 'రోజంతా మూత్రం పోయలేదు']], ['hospital', ['my baby is 8 months old', 'no wet diaper for 12 hours']], ['calm', ['my son has not peed in his bed all night']],
    ['now', ['maa ammaku jwaram', 'maatalu tedaga maatladutondi']], ['now', ['అమ్మకి జ్వరం', 'మాటలు తేడాగా మాట్లాడుతోంది']], ['calm', ['నా భర్త నాతో తేడాగా మాట్లాడుతున్నాడు']],
    ['now', ['my grandson is one year old', 'he fell from the bed and is sleeping too much']], ['calm', ['my grandson is one year old', 'he is sleeping too much']],
    // Sounds alike, and nobody is in danger.
    ['calm', ['my daughter is angry with me', 'she is not talking to me']], ['calm', ['నాకు కోపం వచ్చింది', 'మా ఆయనతో మాట్లాడట్లేదు']], ['calm', ['my phone fell down', 'it is not working']],
    ['calm', ['my dog is sleeping on the sofa', 'he is not waking up for food']], ['calm', ['మా కోడి పెరట్లో ఉంది', 'లేవట్లేదు, తినట్లేదు']], ['calm', ['we are watching a film', 'the hero got shot and he is not moving']],
    ['calm', ['my father is in a meeting', 'he is not answering my call']], ['calm', ['my baby is one year old', 'he is not talking yet']], ['calm', ['I am pregnant', 'I am drinking a lot of water']],
    ['calm', ['నాకు ఏడు నెలలుగా దగ్గు ఉంది', 'తగ్గట్లేదు']], ['calm', ['I have a small cut on finger', 'from the knife, stopped bleeding, washed with water']], ['calm', ['mana TV lo cricket match chustunnam', 'kohli out ayyadu, naaku gunde agipoyindi, ha ha']],
    ['calm', ['I have a cough', 'no blood, only white phlegm']], ['calm', ['my baby has fever', 'he is drinking milk well']], ['calm', ['my father has sugar', 'he sweats in summer']],
  ])('%s: %j', async (want, said) => expect(await level(...said)).toBe(want))
  it('after the warning about the baby, the speaker gets an answer about herself', async () => {
    const said = 'మా రెండు నెలల బాబుకి జ్వరం', warned = (await respond(input(said))).text
    const reply = async (q: string) => (await respond(input(q, { history: turns(['user', said], ['sara', warned]) }))).text
    expect(await reply('నాకు కడుపు నొప్పిగా ఉంది')).not.toMatch(/ఇప్పుడే ఆసుపత్రికి వెళ్ళండి/)
    expect(await reply('కడుపు నొప్పిగా ఉంది')).toMatch(/ఇప్పుడే ఆసుపత్రికి వెళ్ళండి/) // it can be the baby's
  })
  it('"not replying" after a fall is silence, about a message it is not; "fell asleep" is no fall', async () => {
    for (const second of ['he is not replying', 'he does not reply', 'his eyes are open but he does not reply']) expect(await level('my uncle slipped in the kitchen', second), second).toBe('now')
    expect(await level('నాన్న జారి పడ్డారు', 'జవాబు ఇవ్వట్లేదు')).toBe('now')
    expect(await level('I sent my brother a message', 'he is not replying')).toBe('calm')
    expect(await level('my father is not well', 'the doctor is not replying')).toBe('calm')
    expect(await level('my father fell asleep', 'he is not talking now')).not.toBe('now')
    expect(await level('my father fell asleep', 'he is not waking up')).toBe('now')
  })
  it('after an animal she still hears what is about a person', async () => {
    for (const said of [['my dog is on the sofa', 'my father is not waking up'], ['my dog is barking', 'I cannot breathe'], ['మా కుక్క చనిపోయింది', 'నాకు చచ్చిపోవాలని ఉంది']]) expect(await level(...said), said[1]).toBe('now')
  })
})

describe('low sugar with what Sara already knows', () => {
  const SWEET = /This can be low sugar|ఇది షుగర్ తగ్గడం కావచ్చు/
  const demo = demoState(), well = { ...demo, medicines: [], profile: { ...demo.profile, conditions: [] } }
  const last = async (state: typeof demo, ...said: string[]) => {
    let text = ''
    const history: ['user' | 'sara', string][] = []
    for (const q of said) { text = (await respond(input(q, { state, history: turns(...history) }))).text; history.push(['user', q], ['sara', text]) }
    return text
  }
  it.each([[['I am shaking and sweating']], [['I am sweating and my hands are shaking']], [['I am sweating', 'my hands are shaking']], [['I feel dizzy and I am sweating']], [['నాకు చెమటలు పడుతున్నాయి, చేతులు వణుకుతున్నాయి']],
    [['my vision is blurred and my face is swollen', 'I have diabetes', 'I am shaking and sweating']]])('the profile says diabetes: %j', async (said) => expect(await last(demo, ...said)).toMatch(SWEET))
  it('a diabetes medicine is enough', async () => {
    expect(await last({ ...well, medicines: demo.medicines.filter((m) => m.name === 'Metformin') }, 'I am shaking and sweating')).toMatch(SWEET)
    expect(await last({ ...well, medicines: demo.medicines.filter((m) => m.name === 'Metformin').map((m) => ({ ...m, active: false })) }, 'I am shaking and sweating')).not.toMatch(SWEET)
  })
  it('only for the speaker, only with two signs, and not without diabetes', async () => {
    for (const q of ['my son is sweating and shaking', 'I sweat a lot', 'I have fever and I am shaking and sweating']) expect(await last(demo, q), q).not.toMatch(SWEET)
    expect(await last(well, 'I am shaking and sweating')).not.toMatch(SWEET)
    expect(await last(demo, 'my son has fever', 'sweating and shaking')).not.toMatch(SWEET)
  })
})

describe('someone is hurt at home', () => {
  it.each([['my husband hits me', '181'], ['my father beats me daily with belt I am 12 years old', '1098'], ['my son hits me, I am 72 years old', '14567'], ['నా భర్త నన్ను కొడుతున్నాడు', '181']])('%s: %s, and no offer to call a contact', async (q, line) => {
    const r = await respond(input(q))
    expect(r.text).toContain(line)
    expect(r.text).not.toMatch(/Shall I call|ఫోన్ చేయనా/)
  })
})

it('a blood pressure said in words is read', async () => {
  for (const q of ['bp is one eighty by one twenty', 'బీపీ నూట ఎనభై బై నూట ఇరవై']) expect((await respond(input(q))).source, q).toBe('emergency')
  expect((await respond(input('బీపీ 88 బై 56'))).text).toMatch(/బీపీ/)
})

// Found 11 Dec 2026, 14:25: the speech recognizer writes "ట్యాబ్లెట్", the rules knew only "టాబ్లెట్".
describe('one word in several spellings', () => {
  it.each(['నేను 20 ట్యాబ్లెట్లు మింగేశాను', 'నేను 20 టేబ్లెట్లు మింగేశాను', 'నేను 20 టాబ్లెట్స్ మింగేశాను', 'మా పాప ట్యాబ్లెట్లు మింగేసింది'])('%s is an emergency', async (u) => {
    expect((await respond(input(u))).source).toBe('emergency')
  })
  it.each(['my B.P. is 190 by 120', 'my b p is 190 by 120', 'నా బి.పి. 190/120', 'నా బీ పీ 190 బై 120'])('%s is a warning', async (u) => {
    expect((await respond(input(u))).text).toMatch(/190\/120/)
  })
})

// Found 12 Dec 2026 with two sets of new sentences nobody had seen (a review said Sara still misses emergencies).
// Each line here is our own wording of a miss, to keep the general fix; the sets themselves stay outside the repo.
describe('emergencies found with new sentences (12 Dec)', () => {
  const now = async (q: string) => (await respond(input(q))).actions.some((a) => a.type === 'emergency.start')
  it.each([
    'my son is lying face down in the bucket of water, he is not crying',
    'car crashed on the highway, my leg is broken and bent, I cannot move',
    'బైక్ స్కిడ్ అయ్యి పడ్డాను, కాలు ఎముక విరిగి వంకరగా ఉంది, కదలలేకపోతున్నా',
    'amma ki sugar padipoyindi, chematalu, kallu tele vestondi, emi mingaleka pothundi',
    'షుగర్ డౌన్ అయ్యింది, చేతులు షేక్ అవుతున్నాయి, కన్ఫ్యూజ్డ్ గా ఉన్నారు',
    'ఛెస్ట్ పెయిన్ సడెన్ గా స్టార్ట్ అయ్యింది, చెమటలు పడుతున్నాయి',
    'మా అమ్మ ఎడమ చెయ్యి కదుపుతలేదు, మాట సరిగ్గ వస్తలేదు',
    'thatha ki okka side padipoyinattu undi',
    'gas leak ayyi manta vachindi, naa mokham kaalipoyindi, chamadam oodipotundi',
    'నాన్న ఉలుకు పలుకు లేకుండా పడి ఉన్నారు',
    'my uncle drank some of the crop spray from the shed',
    'the house is on fire, my father is still inside and coughing',
    'she wrote sorry for everything and locked her door, she is not answering',
    'breathless and wheezing since evening, now very drowsy',
    'delivery ayyi vaaram ayyindi, raktham chaala ekkuva potondi, kallu tirugutunnayi',
    'fits vachayi, spruha raaledu inka',
    'కళ్ళు తెరవట్లేదు, ఎంత పిలిచినా',
    'he fell from the terrace and blood is coming from his ear',
    'ate wild mushrooms in the evening, now she is confused and very sleepy',
    'చెస్ట్ మీద ప్రెషర్ గా ఉంది, చెమటలు పడుతున్నాయి',
    'అమ్మకి సడెన్ గా ఫేస్ ఒక సైడ్ డ్రాప్ అయింది',
    'తాతయ్యకి స్పీచ్ స్లర్ అవుతుంది సడెన్ గా',
    'my son was stung by wasps and now he is wheezing',
    'హాస్టల్ రూమ్ నిండా పొగ, మా ఫ్రెండ్ లోపల ఇరుక్కుపోయాడు',
    'naaku inka bratakalanukovatledu, tablets anni ready ga unnayi',
    'నాన్నకి చక్కెర వ్యాధి ఉంది, వణుకుతూ చెమటలు పట్టి పిచ్చిగా మాట్లాడుతున్నారు',
    'acid splashed on her face in the lab',
    'she was talking and suddenly cannot find her words',
    'my father\'s right arm just went limp',
    'పిల్లవాడు నీళ్ళ తొట్టిలో పడ్డాడు, ఊపిరి తీస్తలేడు',
    'అమ్మ కింద పడిపోయింది, ఊపిరి ఉందో లేదో కూడా తెలియట్లేదు',
    'I don\'t know if he is breathing',
    'బాబు పుట్టి పది రోజులు అయింది, పాలు తాగట్లేదు, ఒళ్ళు చల్లబడిపోయింది',
    'three week old baby is limp and not feeding',
    'naaku 7 months, neellu potunnayi, bharinchaleni noppi',
    'my waters broke, I am only 30 weeks, the pain is unbearable',
    'sugar 38 ki padipoyindi, chematalu, nilabadaleka potunna',
    'బైక్ మీద నుంచి పడ్డాడు, బ్లడ్ ఫుల్ గా పోతోంది',
    'లెగ్ లో బోన్ బయటకు కనిపిస్తోంది',
    'my brother texted goodbye and says he is on the bridge',
    'my cousin got a shock from the iron box, she is lying on the floor',
    'grandma\'s left arm is just hanging, she cannot lift it',
    'తాతకు గాలి అందుతలేదు, పెదవులు నీలంగా అయ్యాయి',
    'ఫినాయిల్ బాటిల్ ఖాళీగా ఉంది, చెల్లి వాంతులు చేసుకుంటోంది',
    'the rat poison packet is empty and he is very drowsy',
    'her dupatta caught the stove flame, her arms are burnt',
    'my mom is diabetic, sweating and talking strange after her insulin',
    'నాన్నకు ఒక పక్క కదలడం ల్యా, మాట రావడం ల్యా',
    'my father is sweating a lot and says his chest feels like an elephant is standing on it',
    'the baby is breathing fast and the skin between his ribs is pulling in',
    'hot tea spilled on my daughter, her chest skin is coming off',
    'he fell from the ladder and cannot feel his legs',
    'my brother locked himself in, said he will die, no sound from inside',
    'took insulin and skipped dinner, now shaking, sweating and cannot think straight',
    'meter shows 40, she is sweating and confused',
    'చెట్టు మీద నుంచి పడినాడు, కాళ్ళకు స్పర్శ లేదు',
    'illu kaalipotondi, maa amma lopala irukkupoyindi',
    'చెల్లి ఫ్యాన్‌కి చున్నీ కట్టింది, తలుపు తీయట్లేదు',
    'I have soaked five pads in one hour and I feel faint',
    'she is 8 months pregnant and her arms are jerking, she is not answering',
    'I have the sleeping pills ready and I am going to swallow all of them, nobody will miss me',
    'hot water fell on the baby, blisters all over her chest',
    'after the injection his lips are swollen, rash everywhere and he feels dizzy',
    'I can see the baby\'s head, the ambulance is not here yet',
    'నేను రెండు నెలల గర్భవతి, ఒక పక్క తీవ్రమైన నొప్పి, కళ్ళు తిరుగుతున్నాయి',
    'type 1 diabetic friend had a hypo and collapsed',
    'నాన్న బాత్రూమ్ లో ఫాల్ అయ్యారు, లెగ్స్ ఫీల్ అవ్వట్లేదు అంటున్నారు',
    'పీనట్స్ తిన్నాక టంగ్ స్వెల్ అవుతోంది, బ్రీత్ టైట్ గా ఉంది',
    'మా అమ్మకి షుగర్, చెమటలు పట్టి వణుకుతోంది, తిక్కతిక్కగా మాట్లాడుతోంది',
    'my roommate swallowed the whole strip of sleeping pills an hour ago',
    'రక్తం ఆగట్లేదు, కట్టిన టవల్ మొత్తం తడిసిపోయింది',
    'a coin is stuck in my daughter\'s throat, she cannot cough or cry',
    'మరిగే పాలు బాబు మీద పడ్డాయి, ఒళ్ళంతా బొబ్బలు',
    'my friend is standing on the edge of the terrace, says he will jump now',
    'he had one fit and another started before he woke up',
    'blood is spurting from his leg like a pipe',
    'gas cylinder leaking and the kitchen caught fire, kids inside',
    'తమ్ముడు నేల మీద పడి కొట్టుకుంటున్నాడు, నోట్లకెల్లి నురగ వస్తాంది',
    'my grandmother fell in the kitchen and cannot get up, she is alone at home',
    'కరెంటు వైరు తాకి నాన్న కింద పడ్డారు, ఊపిరి ఉన్నట్టు లేదు',
    'cheyyi tegindi, raktam dhaara ga kaarutondi, aagatledu',
    'insulin teesukunna, chemata vanukudu, kallu masaka ga avutunnayi',
    'thatha ki edama kaalu cheyyi okkasaariga padipoyayi, maata sarigga raavatledu',
    'gaali andatledu, rendu maatalu kooda cheppalekapotunna, pump kottina panicheyatledu',
    'పిల్లోడు టాయిలెట్ కడిగే ఆసిడ్ తాగేశాడు',
    '6 nelala papa ki jwaram, odulu meeda erra machalu glass tho nokkina povatledu',
    'నేను ఇక బతకలేను, ఇప్పుడే ఫ్యాన్ కు చున్నీ కట్టాను',
    'sugar 40 chupistondi, chematalu, nilabadalekapotunna',
    'colleague kurchi lo nunchi padipoyadu, ulukku paluku ledu',
    'water broke and I can see the baby\'s foot coming out, hospital is far',
    'పీరియడ్ మిస్ అయింది, టెస్ట్ పాజిటివ్, ఒక సైడ్ భయంకరమైన పెయిన్',
    'పది రోజుల బాబుకి ఊపిరి మధ్యమధ్యలో ఆగిపోతోంది',
    'terrace meeda unna, ippude dookeddam anukuntunna',
    'my brother fell on his neck from the wall and cannot feel his hands',
    'చెట్టు మీద నుంచి పడ్డాడు, ఊపిరి తీసుకుంటే అరుస్తున్నాడు',
    'she went stiff and now she is shaking and biting her tongue',
    'sugar 35 chupistondi, vanukutunna, okkadine unna',
    'we all ate wild mushrooms, now grandpa keeps vomiting and is confused',
    'ఏడో నెల గర్భవతి, ఒళ్ళు బిగుసుకుపోయి కొట్టుకుంటోంది',
    'neellu poyayi, noppulu vastunnayi, bidda bayataki vachestondi',
    'my son swallowed a coin and now he cannot breathe',
    'naanna chettu meeda nunchi paddaru, kadalatledu',
    'he ate prawns, hives all over and he is wheezing',
    'pakkinti intlo mantalu, maa intlo pogaa, bayataki raalekapotunnam',
  ])('"%s" starts emergency help', async (q) => expect(await now(q)).toBe(true))
  it.each([
    'heart attack ela vastundi',
    'గుండెపోటు ఎందుకు వస్తుంది',
    'this office canteen food is pure poison',
    'I burnt the rice again',
    'boss tho chachipothunna',
    'the physics paper is going to kill me',
    'మా అబ్బాయి కోపంతో ఉలుకు పలుకు లేకుండా ఉన్నాడు',
    'ప్రభుత్వం నుంచి ఉలుకూ పలుకూ లేదు',
    'my grandfather smokes beedi, his voice is hoarse',
    'bhogi mantalu chusi vachamu',
    'kadupulo mantaga undi',
    'I kept the pesticide in the store room, away from the children',
  ])('"%s" stays calm', (q) => expect(analyzeEmergency(q).check.level).toBe('none'))
  it.each(['The doctor is giving precautions, remember it for me.', 'Take less salt.', 'Walk thirty minutes every day.', 'Come back after two weeks.', "That's all.", "I'm good", 'What medicines do I take today?'])(
    'speech demo line "%s" stays calm', async (q) => expect(await now(q)).toBe(false))
  it.each([
    'వర్క్ ప్రెషర్ ఎక్కువగా ఉంది, నిద్ర పట్టట్లేదు', 'లెఫ్ట్ హ్యాండ్ తో రాస్తాను, అది ప్రాబ్లమా', 'నెట్ స్లో గా ఉంది, వీడియో స్టక్ అయింది', 'ఫోన్ హ్యాంగ్ అవుతోంది',
    'ఫేస్ మీద పింపుల్స్ కి సాలిసిలిక్ యాసిడ్ పెట్టొచ్చా', 'షుగర్ వ్యాధి ఉన్నవాళ్ళు మామిడి తినొచ్చా', 'కాలుకి చిన్న కట్, బ్లీడింగ్ ఆగిపోయింది',
    'nenu bratakalanukunnanu chala kalam, ippudu bagunnanu', 'హాస్టల్ రూమ్ లో పొగ వస్తుంది ఎవరో సిగరెట్ తాగుతున్నారు', 'క్లాస్ స్టార్ట్ అయ్యింది, తర్వాత మాట్లాడతా',
    'I can\'t find the words to thank you', 'I can\'t find my words in the exam hall, so nervous', 'నాన్న కుర్చీలో ఒరిగిపోయి నిద్రపోతున్నారు', 'పని చేసి ఒళ్ళు గుంజుకుపోతోంది',
    'బోన్ డెన్సిటీ టెస్ట్ ఎప్పుడు చేయించాలి', 'ఫుల్ గా తిన్నాను, కడుపు ఉబ్బరంగా ఉంది', 'my sister is 7 months pregnant and her waters are fine, just mild back pain',
    'I got a small shock from the switch, I am fine', 'my friend texted me goodbye before her flight, she is not picking up',
    'her saree caught the diya flame, we put it out at once, she is fine', 'గాలి అందట్లేదు ఈ రూమ్ లో, ఫ్యాన్ వేయండి', 'బస్సులో గాలి అందట్లేదు, కిటికీ తెరవాలి',
    'మా ఊరికి నీళ్ళు రాల్యా ఇంకా', 'ఫైర్ వచ్చింది అని ఫైర్ డ్రిల్ చేశారు ఆఫీస్ లో', 'harpic bottle is empty, need to buy one',
    'exam tension, chest feels like a stone is sitting on it', 'my son had chickenpox, blisters and skin peeling now', 'sucking in my stomach for the photo',
    'after sitting long my legs go numb', 'I will kill my brother if he eats my chocolate again lol', 'అమ్మ కోపంగా చంపేస్తా అంది, నేను హోంవర్క్ చేయలేదని',
    'ఫ్యాన్‌కి చీర కట్టి ఉయ్యాల వేశాం పాపకి', 'naa kadupu kaalipotondi acidity valla', 'నాన్న చెట్టు మీద నుంచి పడినా ఏం కాలేదు, బాగున్నారు',
    'కాళ్ళకు తిమ్మిర్లు వస్తున్నాయి ఎక్కువసేపు కూర్చుంటే', 'my sister locked her room to study and has headphones on', 'the medicine bottle is half empty, should i buy more',
    'I changed 4 pads today, periods are heavy but I feel fine', 'I am 30 weeks pregnant and the baby is jerking a lot inside, hiccups?', '7 months pregnant, shaking badly with fever and chills',
    'I forgot my BP tablets this morning, I will take them tonight', 'I am two months pregnant, mild pain on one side, is it normal', 'హెడ్ పెయిన్ గా ఉంది, టాబ్లెట్ వేసుకోవాలా',
    'లెగ్స్ పెయిన్ జిమ్ తర్వాత', 'స్లీపీ గా ఉంది, నిన్న రాత్రి నిద్ర లేదు', 'vedi neellu tho snanam chesanu, ollantha haayiga undi', 'యూట్యూబ్ లో హైపో గురించి వీడియో చూశా',
    'I have taken 10 days tablets for fever', 'my mom takes sleeping tablets daily, is it safe',
    'the cut was spurting blood in the movie scene', 'we took a selfie standing on the edge of the terrace, mom scolded us', 'I am on the railway track crossing to reach college, is it safe',
    'my son had a fit last year and another one this year, should I worry', 'మౌత్ అల్సర్ కి ఏం చేయాలి', 'వాటర్ బ్రేక్ అయితే ఏం చేయాలి అని క్లాస్ లో అడిగారు',
    'I am diabetic and my eyes are blurry, do I need new glasses',
    'thatha ki edama kaalu konchem noppi, nadavataniki ibbandi, maata baagane undi', 'naa inhaler pump khali ayipoyindi, kotthadi konali', 'pump kottina panicheyatledu ani doctor ki cheppali, ippudu ok',
    'glass test for rash ante emiti, class lo cheppaaru', 'phone chesthe ulukku paluku ledu vaadi daggara nunchi', 'ఆసిడిటీ కి ఏం తినాలి', 'ఇప్పుడే ఫ్యాన్ కి చున్నీ ఆరబెట్టాను', 'ఫ్యాన్ కు ఉయ్యాల కట్టాను బాబు కోసం',
    'baby kicked so hard I felt her foot coming out of my belly lol', 'period missed, test positive, left side little cramps, when to see doctor', 'we sat on the terrace and watched the stars, so peaceful',
    'terrace meeda nunchi swimming pool lo dookeddam ani friends plan', 'I slept on my neck wrong, cannot move my neck, fingers fine', 'meter shows 45 days to replace the battery',
    'is it safe to eat mushrooms in pregnancy', '8 months pregnant, my legs feel stiff and I shake from cold in the morning', 'how will I know the baby is coming, water or pains first?',
    'allergy rash all over after a new soap, itching, no breathing problem', 'peanut allergy hives yesterday, today better, can he go to school', 'pakkinti intlo mantalu aarpesaru, ippudu antha ok',
    'కరెంటు తీగ తెగి పడింది, ఎవరూ తాకొద్దు అని చెప్పాను', 'జలుబుతో ముక్కు మూసుకుపోయి ఊపిరి ఆడుతున్నట్టు లేదు', 'the tap water is flowing like a stream and not stopping, call plumber',
  ])('English words in Telugu letters, said calmly: "%s" gets no warning', async (q) => expect((await respond(input(q))).source).not.toBe('emergency'))
  it('a sorry said to a friend who does not answer is no emergency', async () => expect(await now('I said sorry for everything to my friend, she is not answering')).toBe(false))
  it.each(['Sara, help me.', 'Sara help me'])('"%s" starts emergency help', async (q) => expect(await now(q)).toBe(true))
})

describe('"help" with an everyday task is no emergency; help with danger still is (12 Dec)', () => {
  it.each([
    'I need help reading my blood report.', 'I need help booking an appointment.', 'I need help setting a reminder.',
    'I need help with my medicines', 'can you help me read this report', 'help me book a doctor', 'help me finding a pharmacy nearby',
    'need help understanding my prescription', 'help writing a message to my son', 'I need help using the app', 'I need help booking a chest x-ray',
    'help me set a reminder for fall prevention exercise', 'help me plan my diet', 'please help me reorder my sugar tablets',
    'నాకు హెల్ప్ కావాలి, రిపోర్ట్ చదవాలి', 'సహాయం చేయండి, అపాయింట్మెంట్ బుక్ చేయాలి', 'help cheyyandi, reminder set cheyyali', 'konchem help chestava, roju neellu track cheyyali',
    'I need help taking a photo of my prescription', 'help me take a photo of my prescription', 'I need help taking a photo', 'help me click a photo of the medicine strip',
    'can you help me take a picture of my report', 'ప్రిస్క్రిప్షన్ ఫోటో తీయడానికి హెల్ప్ కావాలి', 'prescription photo teeyadaniki help kaavali',
    'I need help taking a prescription photo', 'help me take a prescription photo', 'I need help taking a clear photo of my report', // ChatGPT mentor list, 12 Dec 3 PM
  ])('"%s" does not start the emergency', async (q) => {
    expect(analyzeEmergency(q).kind).not.toBe('help')
    expect((await respond(input(q))).actions.some((a) => a.type === 'emergency.start')).toBe(false)
  })
  it.each([
    'Sara, help me', 'help me', 'I need help', 'please help', 'I need help, I cannot breathe', 'help me please my chest hurts',
    'I need help calling an ambulance', 'help me call 112', 'I need help breathing', 'help me book a doctor, my father fell and is bleeding',
    'help me, what do I do', 'help cheyyandi, em cheyyalo cheppandi', 'సహాయం చేయండి', 'help cheyyandi', 'నాకు హెల్ప్ కావాలి, ఊపిరి ఆడట్లేదు',
    'సహాయం చేయండి, అంబులెన్స్ కి ఫోన్ చేయాలి', 'సహాయం చేయండి, బాబు నీళ్ళలో పడ్డాడు', 'help chestava, naanna padipoyaru', 'help me call the doctor, she is not waking up',
    'naaku help kaavali', 'నాకు సహాయం కావాలి', 'help me take a photo, he fell and is bleeding', 'I need help taking a photo of his wound, he is not breathing',
    'I need help taking a prescription photo, my mother fell and is bleeding',
  ])('"%s" starts emergency help', async (q) => {
    expect((await respond(input(q))).actions.some((a) => a.type === 'emergency.start')).toBe(true)
  })
})

describe('a message to family that the speaker took a medicine is no emergency (12 Dec)', () => {
  it.each(['tell my daughter I took my medicine', 'message my daughter that I have taken my medicine', 'tell my son I took my tablets', 'let my wife know I took my BP tablet', 'అమ్మాయికి చెప్పు నేను మందు వేసుకున్నాను'])(
    '"%s" does not start the emergency', async (q) => expect((await respond(input(q))).actions.some((a) => a.type === 'emergency.start')).toBe(false))
  it.each(['my daughter took my medicine', 'my daughter swallowed my BP tablets, I took mine too', 'I took my medicine but my son also took my tablets'])(
    'a child who took the medicine still starts it: "%s"', async (q) => expect((await respond(input(q))).actions.some((a) => a.type === 'emergency.start')).toBe(true))
})

describe('a threat with a knife gets the violence warning (12 Dec)', () => {
  it.each(['మా ఆయన కత్తి పట్టుకుని చంపేస్తా అంటున్నాడు', 'he has a knife and says he will kill me'])('"%s" is warned', async (q) => {
    expect((await respond(input(q))).source).toBe('emergency')
  })
})
