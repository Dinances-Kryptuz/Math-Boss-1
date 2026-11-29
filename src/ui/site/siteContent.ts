// Public website copy. Plain data so tests can scan it. House rules for this file:
//   * no testimonials, usage statistics, district names, certifications or endorsements (none exist yet);
//   * nothing here claims FERPA/COPPA compliance or certification: legal text is a DRAFT that needs qualified legal and district review.

export const HEADLINE = 'Your class. One boss. Endless opportunities to learn.';
export const SUBHEAD = 'Math Boss turns daily math practice into a cooperative classroom game. Students answer questions, grow their characters, and defeat a weekly boss together while you stay in control of the curriculum.';

export const STEPS = [
  { title: 'Answer math questions', body: 'Each student gets a short Daily Review matched to your class settings. Hints help, and every question is eventually answered correctly.' },
  { title: 'Earn coins, grow a character', body: 'Correct answers earn coins that buy permanent upgrades. Progress is kept from week to week.' },
  { title: 'Defeat bosses together', body: 'Everyone in the class attacks the same boss and defends the same castle. Students who practice help the whole class.' },
  { title: 'Monitor learning', body: 'Teachers see participation, accuracy and boss progress for their own classes, and control which skills appear.' },
];

export const BENEFITS = [
  { title: 'Teacher-controlled curriculum', body: 'Choose skills, daily question counts and difficulty for each class. Answer keys and bonus questions stay on the server, never in the student page.' },
  { title: 'Cooperative boss battles', body: 'One shared boss and castle per class. Practice by any student moves the whole class forward, so the game rewards effort, not rankings.' },
  { title: 'Daily spiral review', body: 'Short daily sets revisit earlier skills. Students keep practicing even after a topic ends.' },
  { title: 'Persistent progression', body: 'Coins and upgrades carry across weekly campaigns, so earlier work always counts.' },
  { title: 'Privacy-minded by design', body: 'We collect only what the game needs, show students by classroom nickname, and show no ads. See the privacy overview.' },
];

export const FAQ: { q: string; a: string }[] = [
  { q: 'Is Math Boss free?', a: 'During the pilot there is no charge and nothing to buy. Future pricing has not been decided; see the pricing page.' },
  { q: 'How do teachers get access?', a: 'Sign in with Google and send a short registration with your school or organization. Access starts as pending and is turned on after review.' },
  { q: 'How do students join?', a: 'Students sign in with their school Google account, enter the class code from their teacher, and choose a nickname. Enrollment is limited to classes whose school has been authorized for the pilot.' },
  { q: 'What do you store about students?', a: 'An account identifier, the nickname they pick, class membership, their answers and results, and game progress. The privacy overview lists this in detail.' },
  { q: 'My school account will not sign in. What now?', a: 'Some school Google accounts need a district administrator to allow third-party sign-in. Ask your technology coordinator to approve Math Boss, or contact us.' },
  { q: 'Are there ads or tracking?', a: 'No ads, no behavioral tracking, and student information is never sold.' },
  { q: 'Is Math Boss FERPA or COPPA compliant?', a: 'We have built technical foundations for privacy reviews, but Math Boss has not been certified or legally reviewed. Do not treat any page here as legal advice or approval.' },
];

export const DRAFT_NOTICE = 'DRAFT — not reviewed by a lawyer or any school district. This text must be reviewed and replaced before public launch. It is not a statement of legal compliance.';

export interface LegalSection { heading: string; body: string }
export const PRIVACY_SECTIONS: LegalSection[] = [
  { heading: 'What we collect', body: 'Sign-in identifier (Firebase account ID), the classroom nickname a student chooses, class membership, answers and results to math questions, and game progress (coins, upgrades, donations). For teachers: Google account name and email, and the school or organization entered at registration. For students signing in with Google, the school email is held by the sign-in service; Math Boss does not request Drive, Gmail, contacts or Classroom access.' },
  { heading: 'What we do not collect', body: 'Home addresses, phone numbers, precise location, birthdates, advertising profiles, or Google profile photos. We do not store Google access tokens.' },
  { heading: 'Why we collect it', body: 'Only to run the classroom game: show a student their own progress, let a teacher see their own class, and keep the shared boss battle working.' },
  { heading: 'Who can see it', body: 'A student sees their own progress and their classroom\'s shared battle. A teacher sees only their own classes. Platform administrators see teacher account details, not student records by default, and their actions are logged.' },
  { heading: 'Where it is stored', body: 'Google Firebase (Authentication, Firestore, Cloud Functions, Hosting). These are third-party service providers acting for the school. No other third parties receive student information.' },
  { heading: 'Retention and deletion', body: 'Teachers can remove a student from a class or archive a class. Deletion requests are handled by the school or by us on the school\'s instruction. See docs/PRIVACY_ARCHITECTURE.md for exactly what is removed, what is kept and what happens to backups. Final retention periods are to be set with schools.' },
  { heading: 'School control', body: 'Student records belong to the school. Student enrollment is switched on only for schools that have been explicitly authorized by us, with a data privacy agreement on record.' },
  { heading: 'Security and incidents', body: 'Access is checked on the server for every sensitive action, private answer data is not sent to browsers, and administrator actions are logged. An incident response plan and notification procedure are still to be written and reviewed.' },
  { heading: 'Items needing legal and district review', body: 'FERPA, COPPA, Ohio student privacy requirements (including Ohio Revised Code provisions on student data), district data privacy agreements, parental consent approach, and retention schedules. None of these has been approved.' },
  { heading: 'Contact', body: 'A privacy contact will be published before public launch.' },
];
export const TERMS_SECTIONS: LegalSection[] = [
  { heading: 'Pilot use', body: 'Math Boss is a pilot educational game offered as-is to approved teachers and authorized schools. Access can be paused or ended.' },
  { heading: 'Accounts', body: 'Teachers must register and be approved. Teachers are responsible for the classes they create and for entering only classroom nicknames, not student full names, where possible.' },
  { heading: 'Acceptable use', body: 'No attempts to access other classes, read answer keys, or disrupt the service. Abuse protections may limit requests.' },
  { heading: 'Student information', body: 'Governed by the privacy overview and any signed data privacy agreement with a school.' },
  { heading: 'Changes, liability, governing law', body: 'To be written with legal counsel before public launch.' },
];
export const PRICING_COPY = {
  heading: 'Pricing',
  body: 'Math Boss is free for approved pilot teachers. Plans are being designed, and nothing here is a quote or an offer. There is no checkout, and no payment information is collected. Whatever is free today will not be removed without notice.',
  tiers: [
    { name: 'Free', note: 'Concept only. A small number of classes.' },
    { name: 'Professional', note: 'Concept only. More classes and advanced reporting.' },
    { name: 'School', note: 'Concept only. Organization-level administration.' },
  ],
};

export type SiteRoute = 'home' | 'pricing' | 'privacy' | 'terms' | 'faq' | 'support';
const ROUTES: SiteRoute[] = ['home', 'pricing', 'privacy', 'terms', 'faq', 'support'];
export function routeFromHash(hash: string): SiteRoute {
  const r = hash.replace(/^#\/?/, '') as SiteRoute;
  return ROUTES.includes(r) ? r : 'home';
}
