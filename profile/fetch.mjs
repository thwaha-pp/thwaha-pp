import { readFile, mkdir, writeFile } from 'node:fs/promises'

const token = process.env.GITHUB_TOKEN
if (!token) {
  console.log('No GITHUB_TOKEN. Keeping cached data or using labeled samples.')
  process.exit(0)
}
const { username } = JSON.parse(await readFile('profile/config.json'))
async function query(fields, cursor = null) {
  const paging = fields.includes('$cursor') ? ', $cursor:String' : ''
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      query: 'query($login:String!' + paging + '){user(login:$login){' + fields + '}}',
      variables: { login: username, cursor }
    })
  })
  if (!response.ok) throw Error('GitHub HTTP ' + response.status)
  const { data, errors } = await response.json()
  if (errors) console.warn(errors.map(e => e.message))
  return data?.user
}

const result = { username }
try {
  const user = await query(`followers { totalCount }
    contributionsCollection {
      totalCommitContributions totalPullRequestContributions totalIssueContributions
      contributionCalendar { weeks { contributionDays { date contributionCount } } }
    }`)
  result.followers = user?.followers?.totalCount
  const c = user?.contributionsCollection
  result.commits = c?.totalCommitContributions
  result.prs = c?.totalPullRequestContributions
  result.issues = c?.totalIssueContributions
  const days = c?.contributionCalendar?.weeks?.flatMap(w => w?.contributionDays)
  if (days?.length && days.every(d => d?.date && Number.isInteger(d.contributionCount)))
    result.days = days.map(d => [d.date, d.contributionCount])
} catch (error) { console.warn(error.message) }

try {
  const repos = []
  let cursor
  do {
    const user = await query(`repositories(first:50,after:$cursor,privacy:PUBLIC,ownerAffiliations:[OWNER]) {
      totalCount pageInfo { hasNextPage endCursor }
      nodes { stargazerCount languages(first:100) { totalCount edges { size node { name } } } }
    }`, cursor)
    const page = user?.repositories
    if (!page) break
    result.repos = page.totalCount
    repos.push(...page.nodes)
    cursor = page.pageInfo.hasNextPage ? page.pageInfo.endCursor : null
  } while (cursor)
  if (repos.length === result.repos) {
    if (repos.every(r => Number.isInteger(r?.stargazerCount)))
      result.stars = repos.reduce((sum,r) => sum + r.stargazerCount, 0)
    const sizes = new Map()
    for (const repo of repos) {
      const { edges, totalCount } = repo.languages
      if (edges.length !== totalCount) throw Error('Incomplete language data')
      for (const { size, node } of edges) {
        if (!Number.isInteger(size)) throw Error('Missing language size')
        sizes.set(node.name, (sizes.get(node.name) ?? 0) + size)
      }
    }
    result.languages = Object.fromEntries(sizes)
  }
} catch (error) { console.warn(error.message) }

if (Object.entries(result).some(([key,value]) => key !== 'username' && value != null)) {
  await mkdir('profile/data', { recursive: true })
  await writeFile('profile/data/github.json', JSON.stringify(result, null, 2))
} else console.warn('GitHub data unavailable. Keeping cache or labeled samples.')