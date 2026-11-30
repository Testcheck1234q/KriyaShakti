import assert from 'node:assert/strict';
import { parseVoiceTranscript } from './voiceParser.js';

const tests = [
  {
    name: '1. Hindi/Hinglish work log (empty unspoken fields stay "")',
    run: () => {
      const res = parseVoiceTranscript(
        'Maine Rajan contractor ke site pe das din kaam kiya, aath sau rupaye din',
        { currentVoiceState: 'IDLE' }
      );
      assert.equal(res.intent, 'work_log');
      assert.equal(res.contractor, 'Rajan');
      assert.equal(res.days, 10);
      assert.equal(res.rate, 800);
      assert.equal(res.total, 8000);
      assert.equal(res.job, '');
      assert.equal(res.startDate, '');
      assert.equal(res.site, '');
    },
  },
  {
    name: '2. Natural English with arbitrary contractor Kabir & Bengaluru site',
    run: () => {
      const res = parseVoiceTranscript(
        'I have worked for five days for a daily rate of 500 rupees and my contractor was Kabir and the site I worked on was in Bengaluru',
        { currentVoiceState: 'IDLE' }
      );
      assert.equal(res.intent, 'work_log');
      assert.equal(res.days, 5);
      assert.equal(res.rate, 500);
      assert.equal(res.total, 2500);
      assert.equal(res.contractor, 'Kabir');
      assert.equal(res.site, 'Bengaluru');
    },
  },
  {
    name: '3. Natural English with dailyHours (8 hours a day), Kabir & Bengaluru',
    run: () => {
      const res = parseVoiceTranscript(
        'I worked 5 days, 8 hours a day at 500 rupees, my contractor was Kabir and site was in Bengaluru',
        { currentVoiceState: 'IDLE' }
      );
      assert.equal(res.intent, 'work_log');
      assert.equal(res.days, 5);
      assert.equal(res.dailyHours, 8);
      assert.equal(res.rate, 500);
      assert.equal(res.total, 2500);
      assert.equal(res.contractor, 'Kabir');
      assert.equal(res.site, 'Bengaluru');
    },
  },
  {
    name: '4. Hinglish mixed sentence with Kabir, Bengaluru, 5 days, 8 ghante, 500 rupaye',
    run: () => {
      const res = parseVoiceTranscript(
        'Maine Kabir contractor ke site Bengaluru mein paanch din aath ghante kaam kiya 500 rupaye rate',
        { currentVoiceState: 'IDLE' }
      );
      assert.equal(res.intent, 'work_log');
      assert.equal(res.days, 5);
      assert.equal(res.dailyHours, 8);
      assert.equal(res.rate, 500);
      assert.equal(res.total, 2500);
      assert.equal(res.contractor, 'Kabir');
      assert.equal(res.site, 'Bengaluru');
    },
  },
  {
    name: '5. Kanglish with Rajan, Indiranagar, 10 days, 8 hours, 800 rate',
    run: () => {
      const res = parseVoiceTranscript(
        'Rajan avara Indiranagar site alli hattu dina entu gante kelasa madide entu nooru rupayi',
        { currentVoiceState: 'IDLE' }
      );
      assert.equal(res.intent, 'work_log');
      assert.equal(res.days, 10);
      assert.equal(res.dailyHours, 8);
      assert.equal(res.rate, 800);
      assert.equal(res.total, 8000);
      assert.equal(res.contractor, 'Rajan');
      assert.equal(res.site, 'Indiranagar');
    },
  },
  {
    name: '6. Correction patches rate and dailyHours independently',
    run: () => {
      const case1 = parseVoiceTranscript(
        'Maine Rajan contractor ke site pe das din kaam kiya, aath sau rupaye din',
        { currentVoiceState: 'IDLE' }
      );
      const resRate = parseVoiceTranscript('Rate is nine hundred', {
        currentVoiceState: 'AWAITING_CORRECTION',
        draftRecord: case1,
      });
      assert.equal(resRate.days, 10);
      assert.equal(resRate.rate, 900);
      assert.equal(resRate.total, 9000);
      assert.equal(resRate.contractor, 'Rajan');

      const resHours = parseVoiceTranscript('ghante das hai', {
        currentVoiceState: 'AWAITING_CORRECTION',
        draftRecord: resRate.patchedRecord,
      });
      assert.equal(resHours.dailyHours, 10);
      assert.equal(resHours.rate, 900);
      assert.equal(resHours.days, 10);
    },
  },
  {
    name: '7. Payment extraction',
    run: () => {
      const res = parseVoiceTranscript('Rajan ne paanch hazaar diye', {
        currentVoiceState: 'IDLE',
      });
      assert.equal(res.intent, 'payment');
      assert.equal(res.payer, 'Rajan');
      assert.equal(res.amount, 5000);
      assert.equal(res.method, 'Cash');
    },
  },
  {
    name: '8. Grievance extraction (Hinglish & Kanglish)',
    run: () => {
      const r1 = parseVoiceTranscript('Pay nahi mila', { currentVoiceState: 'IDLE' });
      assert.equal(r1.intent, 'grievance');
      const r2 = parseVoiceTranscript('Sambala kottilla', { currentVoiceState: 'IDLE' });
      assert.equal(r2.intent, 'grievance');
    },
  },
  {
    name: '9. Voice navigation, ambiguity, confirm YES/NO, and too short',
    run: () => {
      const nav = parseVoiceTranscript('Show my pending wages', { currentVoiceState: 'IDLE' });
      assert.equal(nav.intent, 'navigate');
      assert.equal(nav.targetTab, 'wages');

      const amb = parseVoiceTranscript('Rajan site pe aath sau ya nau sau rupaye, das din', {
        currentVoiceState: 'IDLE',
      });
      assert.deepEqual(amb.ambiguity, { field: 'rate', options: [800, 900] });

      assert.equal(
        parseVoiceTranscript('Haan', { currentVoiceState: 'CONFIRMING_RECORD' }).intent,
        'confirm_yes'
      );
      assert.equal(
        parseVoiceTranscript('Nahi', { currentVoiceState: 'CONFIRMING_RECORD' }).intent,
        'confirm_no'
      );
      assert.equal(
        parseVoiceTranscript('hello', { currentVoiceState: 'IDLE' }).error,
        'TOO_SHORT'
      );
    },
  },
];

let passed = 0;
for (const t of tests) {
  try {
    t.run();
    passed += 1;
    console.log(`PASS: ${t.name}`);
  } catch (err) {
    console.error(`FAIL: ${t.name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

console.log(`\n${passed}/${tests.length} parser assertions passed.`);
