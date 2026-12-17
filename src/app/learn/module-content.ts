import type { Route } from 'next'
import assessments from '@/lib/data/craft-assessments.json'
import { craftContent } from '@/lib/data/craft-catalog'
import type { LearningModule } from '@/types/domain'

type Tutorial = {
  difficulty: string
  skills: string[]
  video?: { url: string; title: string; creator: string; duration?: string; startSeconds?: number }
  about: string[]
  materials: string[]
  steps: [string, string][]
  checklist: string[]
  outcomes: string[]
  sample?: { description: string; quality: string[]; requiredPhotos?: number }
}

const crochet: Record<number, Tutorial> = {
  1: {
    difficulty: 'Beginner',
    skills: ['Foundation stitching', 'Tension control', 'Yarn handling', 'Hand coordination'],
    video: { url: 'https://www.youtube.com/watch?v=aAxGTnVNJiE', title: 'How to Crochet for Absolute Beginners: Part 1', creator: 'simplydaisy', duration: '8:36' },
    about: [
      'simplydaisy shows how to tie a slip knot, create a foundation chain, and begin working into it with single crochet. For this module, pause after making the chain to check that the loops are even and easy to work into.',
      'An even chain gives the rows that follow a consistent starting width. Practice making a chain you can count and stitch into comfortably. That consistency helps when making several pieces to the same size for a handmade Opportunity.',
    ],
    materials: ['Cotton practice yarn', '4.0 mm crochet hook', 'Measuring tape'],
    steps: [
      ['Set up the hook', 'Tie a slip knot and adjust the loop so it slides easily.'],
      ['Crochet 15 chains', 'Wrap the yarn over the hook and pull it through the loop. Repeat at a steady pace.'],
      ['Check the foundation', 'Count the V-shaped chains and look for evenly sized loops.'],
    ],
    checklist: ['Tie a slip knot without help', 'Count 15 foundation chains', 'Check that the loops are evenly sized'],
    outcomes: ['Create a foundation chain with even tension', 'Count stitches before starting the first row'],
    sample: { description: 'Make a foundation chain and photograph it flat so all 15 stitches are visible.', quality: ['15 countable chain stitches', 'Evenly sized loops', 'Clear photo showing the full chain'] },
  },
  2: {
    difficulty: 'Beginner',
    skills: ['Single crochet', 'Row turning', 'Stitch counting', 'Edge control'],
    video: { url: 'https://youtu.be/80YEYnyw11w', title: 'How to Crochet for Absolute Beginners · UK Double / US Single', creator: 'Bella Coco', duration: '11:47' },
    about: [
      'Bella Coco demonstrates the US single crochet stitch, called double crochet in UK terminology. The video walks through working in rows, correcting mistakes, and finishing yarn ends.',
      'Use your foundation chain to practice even rows and count the stitches at each turn. Keeping the edges straight and the stitch count consistent helps you make repeatable pieces for coaster and swatch Opportunities.',
    ],
    materials: ['Cotton practice yarn', '4.0 mm crochet hook', 'Stitch markers', 'Scissors'],
    steps: [
      ['Start the first row', 'Insert the hook into the second chain from the hook and work across.'],
      ['Turn and repeat', 'Make the turning chain and work back across. Complete three rows.'],
      ['Check both edges', 'Count 14 stitches in each row and check that the edges stay straight.'],
    ],
    checklist: ['Work three single crochet rows', 'Count 14 stitches in each row', 'Check both edges for missed stitches'],
    outcomes: ['Work flat rows in single crochet', 'Identify a missing or extra stitch by counting'],
    sample: { description: 'Work three rows of single crochet and photograph the swatch flat.', quality: ['Three completed rows', '14 stitches per row', 'Even tension and straight edges'] },
  },
  3: {
    difficulty: 'Beginner practice',
    skills: ['Single crochet', 'Sizing', 'Finishing techniques', 'Quality inspection'],
    video: { url: 'https://www.youtube.com/embed/CzfDFltvkCU', title: 'Como hacer un POSAVASOS cuadrado a CROCHET', creator: 'Danyprinn digitalcrochet' },
    about: [
      'Danyprinn demonstrates making a square crochet coaster and shows the single crochet stitch used for the piece. Watch how repeated rows form a flat square.',
      'Use the technique for LatTwel’s separate 10 cm Practice Sample. Measure your piece and weave in the ends. A clear photo of a flat, neat coaster demonstrates the sizing and finish Vendors look for in a matching production Opportunity.',
    ],
    materials: ['Cotton yarn', '4.0 mm crochet hook', 'Tapestry needle', 'Scissors', 'Measuring tape'],
    steps: [
      ['Build the square', 'Work 10 rows of cotton single crochet and check the dimensions as you go.'],
      ['Finish the ends', 'Fasten off and weave the yarn tails neatly into the reverse side.'],
      ['Photograph the result', 'Lay the coaster flat and capture all four edges in natural light.'],
    ],
    checklist: ['Measure the finished coaster', 'Check that the square lies flat', 'Photograph all four edges clearly'],
    outcomes: ['Produce a neat cotton coaster to a target size', 'Prepare a clear Practice Sample photo for LatTwel'],
    sample: {
      description: 'Make a cotton coaster approximately 10 × 10 cm and submit a clear photo of the entire piece.',
      quality: ['Flat square with straight edges', 'Consistent stitches and no loose ends', 'Well-lit photo showing the full coaster'],
    },
  },
}

export function moduleTutorial(module: LearningModule): Tutorial | undefined {
  const detail = craftContent.get(module.id)
  const assessment = (assessments as Record<string, { activity: string; photoGuidance: string; criteria: string[]; requiredPhotos: number }>)[module.id]
  if (detail) return {
    ...detail,
    sample: assessment ? { description: assessment.activity + '. ' + assessment.photoGuidance, quality: assessment.criteria, requiredPhotos: assessment.requiredPhotos } : undefined,
    about: detail.about ?? [detail.summary],
    steps: detail.steps.map(([title,instruction]): [string,string] => [title,instruction]),
  }
  return module.skill === 'crochet' && module.id.startsWith('11111111-')
    ? crochet[module.order_index]
    : undefined
}
export function moduleHref(id: string): Route {
  return `/learn/${encodeURIComponent(id)}` as Route
}
