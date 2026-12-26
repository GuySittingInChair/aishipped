// Two optional guests in the feed, off until someone presses their button. The photos are real, openly licensed and
// only resized. Every word here was written for this site: none of it is a quote, and neither man is involved.
type Photo = { img: string; page: string; credit: string };
const commons = (file: string) => 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(file.replace(/ /g, '_'));

const TC = ['03', '01', '02', '04', '08', '07'].map((n, i) => ({ img: `/friends/dario-${i}.jpg`, page: commons(`Dario Amodei at TechCrunch Disrupt 2023 ${n}.jpg`), credit: 'photo: TechCrunch · CC BY 2.0 · resized' }));
export const DARIO_PHOTOS: Photo[] = [...TC, { img: '/friends/dario-6.jpg', page: commons('Dario Amodei in 2023.jpg'), credit: 'photo: UK Prime Minister · CC BY 2.0 · resized' }];

export const DARIO_LINES = [
	'the curls are load-bearing',
	'a machine of loving grace, human edition',
	'professional worrier, amateur ray of sunshine',
	'he would explain scaling laws to your grandma, gently',
	'glasses on, hopes cautiously up',
	'talks with his hands because the ideas are that big',
	'has a PhD in biophysics and a minor in being adorable',
	'somewhere, a very long essay is about to happen',
	'the blue shirt knows what it did',
	'thinking so hard you can almost hear it, teehee',
	'made of 40% hair, 60% footnotes',
	'every good future needs a guy who reads the fine print',
	'he paused mid-sentence and a flower bloomed',
	'would absolutely hold your umbrella during a risk assessment',
	'soft launch of a smile',
	'the vibes are aligned',
];

const andy = (id: string) => ({ page: commons(`Bill Gates makes speech at food poverty event in London (${id}).jpg`), credit: 'photo: Andy Thornley · CC BY 2.0 · resized' });
export const BILL_PHOTOS: Photo[] = [
	{ ...andy('12887059774') },
	{ page: commons('Ken Shipp-DOE Photo (13784278013) (cropped).jpg'), credit: 'photo: Ken Shipp, US Department of Energy · public domain' },
	{ ...andy('12885357884') },
	{ ...andy('12884924765') },
	{ ...andy('12886749763') },
	{ page: commons('Bill Gates July 2014.jpg'), credit: 'photo: DFID · CC BY 2.0 · resized' },
	{ page: commons('Bill Gates 2014.jpg'), credit: 'photo: Ministerie van Buitenlandse Zaken · CC BY-SA 2.0 · resized' },
	{ page: commons('Bill Gates World Economic Forum 2013.jpg'), credit: 'photo: World Economic Forum · CC BY-SA 2.0 · resized' },
].map((p, i) => ({ img: `/friends/bill-${i}.jpg`, ...p }));

// [title, verse, the true thing behind it]
export const BILL_POEMS: [string, string, string][] = [
	['Bill, considering the very small', 'It has no heart, no breath, no name,\na folded note, a borrowed flame.\nHe takes his glasses off to see\nhow small a thing can mean the sea.', 'a virus is a set of genes in a protein coat: it cannot copy itself without a living cell'],
	['The Sea, by Lamplight', 'In every spoon of ocean, more\nthan all the lanterns on the shore.\nHe holds the spoon up to the light\nand wishes every one goodnight.', 'a teaspoon of seawater holds millions of viruses, nearly all of them harmless to people'],
	['Inheritance', 'Long before the first hello\na virus wandered in, and so\na piece of every heart that beats\nis written on its folded sheets.\nBill hears this, puts his pencil down,\nand loves the whole unlikely town.', 'about 8% of human DNA was left behind by ancient viruses'],
	['Lullaby for the Placenta', 'An old invader, tired of war,\nput down its sword behind the door\nand learned to hold, and learned to keep\na mother and her child asleep.', 'syncytin, a protein the human placenta needs, came from an ancient virus'],
	['Tulips', 'The petals broke in flame and cream;\nall Holland paid to buy the dream.\nThe painter was too small to see.\n"Bravo," sighs Bill, "but let them be."', 'the prized striped tulips of the 1600s got their stripes from a virus'],
	['Two Drops', 'Two drops of morning on the tongue,\na door held open for the young.\nHe counts the children, not the cost:\nthe dance, the race, the shoe not lost.', 'wild polio cases have fallen more than 99% since 1988; his foundation is one of the funders of that work'],
	['Goodbye, Smallpox', 'Three thousand years you walked with kings.\nNow silence, and the small bird sings.\nHe bows to where you used to be\nand loves the wide tranquillity.', 'smallpox was declared gone in 1980, the first human disease ever wiped out'],
	['Phage', 'A lander on six slender feet\ncomes down like snow along the street.\nIt only hunts what hunts us. Hush.\nBill waves at it, and starts to blush.', 'bacteriophages are viruses that infect only bacteria; some are used to treat infections'],
	['Handwashing Sonnet, Abridged', 'Shall I compare thee to a bar of soap?\nThou art more fleeting, wrapped in fat and fear.\nTwo hands, warm water, twenty beats of hope,\nand all thy little crown shall disappear.', 'soap pulls apart the fatty envelope around viruses such as flu and coronaviruses'],
	['The Unalive', 'Not quite alive, not quite a stone,\nit cannot even be alone.\nHe reads this twice. He dims the light.\nHe writes it a small poem that night.', 'whether viruses count as living things is still argued about'],
];
