const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    for (const width of [375, 1280]) {
      const p = await browser.newPage({ viewport: { width, height: 840 } })
      p.setDefaultTimeout(3500)
      const errors = []
      p.on('pageerror', (e) => errors.push(e.message))
      p.on('dialog', (d) => d.accept())
      const button = (name) =>
        p.getByRole('button', { name, exact: true }).first().click()
      const nav = (name) =>
        p.locator('nav:visible').getByText(name, { exact: true }).click()
      const check = async () =>
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth
          ),
          p.url()
        )
      try {
        await p.goto('http://127.0.0.1:3190')
        await p.getByText('Local Preview', { exact: true }).first().waitFor()
        await button('Worker')
        await nav('Opportunities')
        await p
          .getByText('Matched — Ready to Apply', { exact: true })
          .first()
          .waitFor()
        await button('Vendor')
        await p.locator('form select').waitFor()
        await check()
        const product = p.locator('form select')
        assert.equal(await product.locator('option').count(), 11)
        await button('Publish Opportunity')
        assert.equal(
          await product.evaluate((el) => el.validity.valueMissing),
          true
        )
        await product.selectOption('Crochet Keychains')
        await p
          .getByLabel(
            width === 375
              ? 'Vendor Provides Materials'
              : 'Worker Provides Materials',
            { exact: true }
          )
          .check()
        await p
          .getByLabel(
            width === 375
              ? 'Worker Delivers to Vendor'
              : 'Vendor Collects from Worker',
            { exact: true }
          )
          .check()
        await p
          .getByLabel('Material instructions', { exact: false })
          .fill('Gold rings and cotton')
        await p
          .getByLabel('Collection or delivery instructions', { exact: false })
          .fill('Weekday mornings')
        await button('Publish Opportunity')
        await p.getByText('Crochet Keychains published successfully.').waitFor()
        assert.equal(await product.inputValue(), '')
        await p.reload()
        await p.getByText('Weekday mornings', { exact: false }).waitFor()
        const rows = await p.evaluate(
          () => JSON.parse(sessionStorage.her_preview_dataset_v1).opportunities
        )
        assert.equal(
          rows.filter((o) => o.material_notes === 'Gold rings and cotton')
            .length,
          1
        )
        assert.equal(
          rows.filter((o) => o.material_provider && o.delivery_method).length,
          16
        )
        assert.equal(rows[0].skill_required, 'crochet')
        await button('Worker')
        await nav('Onboarding')
        await p.locator('main select').last().selectOption('yes')
        const photo = {
          name: 'test.png',
          mimeType: 'image/png',
          buffer: Buffer.from(
            'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aZkAAAAASUVORK5CYII=',
            'base64'
          ),
        }
        await p.locator('input[type=file]').first().setInputFiles(photo)
        await button('Save & Build Daily Plan')
        await p.waitForFunction(
          () =>
            JSON.parse(sessionStorage.her_preview_dataset_v1).profiles[0]
              .practice_sample_url
        )
        await nav('Opportunities')
        await p.getByText('Gold rings and cotton', { exact: false }).waitFor()
        await check()
        await button('Apply Now')
        await button('Vendor')
        assert.deepEqual(await p.locator('nav:visible a').allTextContents(), [
          'Opportunities',
          'Applicants',
          'Transactions',
          'Impact Report',
        ])
        await nav('Applicants')
        await p.getByText('Accept Applicant').first().waitFor()
        await p
          .getByLabel('Opportunity', { exact: true })
          .selectOption(rows[0].id)
        await check()
        await p.getByRole('searchbox').fill('Thiri')
        await button('Pending')
        if (width === 1280) {
          await button('Reject Applicant')
          await button('Worker')
          await nav('My Work')
          await p.getByText('not selected', { exact: true }).first().waitFor()
        } else {
          await button('Accept Applicant')
          await nav('Transactions')
          await p
            .getByRole('heading', {
              name: 'Crochet Keychains',
              exact: true,
            })
            .waitFor()
          await check()
          await button('Worker')
          await nav('Transactions')
          await p.getByText('View Details', { exact: true }).first().click()
          await p.getByText('Weekday mornings', { exact: false }).waitFor()
          await p
            .getByText('Submit in My Work', { exact: false })
            .first()
            .click()
          await p
            .getByRole('heading', { name: 'Crochet Keychains' })
            .first()
            .waitFor()
          await p.locator('textarea').first().fill('All twenty ready')
          const upload = p.locator('input[type=file]').first()
          await upload.setInputFiles({
            name: 'bad.png',
            mimeType: 'image/png',
            buffer: Buffer.from('not a png'),
          })
          await p
            .getByText('The file contents do not match the photo format.')
            .waitFor()
          await upload.setInputFiles(
            'public/demo/submissions/crochet-flowers.webp'
          )
          await p.getByAltText('Finished pieces preview').waitFor()
          await button('Submit Finished Work')
          await p.getByText('Finished work submitted for review.').waitFor()
          await p.reload()
          await p.getByText('All twenty ready').waitFor()
          await button('Vendor')
          await nav('Transactions')
          await p
            .getByLabel('Opportunity', { exact: true })
            .selectOption(rows[0].id)
          await p.getByText('Review Submission', { exact: true }).click()
          await p.getByText('All twenty ready').waitFor()
          await p.getByText('View Finished Product').click()
          await p.getByRole('dialog').waitFor()
          await p.keyboard.press('Escape')
          await button('Approve Work & Mark Paid')
          await p.getByText('221,000 MMK', { exact: true }).waitFor()
          await nav('Impact Report')
          await p.getByText('303,000 MMK', { exact: true }).waitFor()
          await button('Worker')
          await nav('Transactions')
          await p.getByText('86,000 MMK', { exact: true }).waitFor()
          await button('Paid')
          await p
            .getByRole('heading', {
              name: 'Crochet Keychains',
              exact: true,
            })
            .waitFor()
          await check()
          await p.reload()
          await p.getByText('86,000 MMK', { exact: true }).waitFor()
          await p
            .getByRole('heading', {
              name: 'Crochet Keychains',
              exact: true,
            })
            .waitFor()
        }
        if (width === 375) {
          await button('Paid')
          await p.getByText('View Details', { exact: true }).first().click()
          await p.getByText('All twenty ready').waitFor()
          await p.getByText('View Finished Product').first().click()
          await p.waitForFunction(
            () =>
              document.querySelector('dialog[open] img')?.naturalWidth === 1280
          )
          await button('Close')
          await nav('My Work')
          await p.getByText('All twenty ready').waitFor()
          await p
            .getByText('Approved & Paid — 36,000 MMK', { exact: false })
            .waitFor()
        }
        await button('Vendor')
        await nav('Applicants')
        await p.getByRole('searchbox').fill('May Thiri')
        await button('Pending')
        await button('Accept Applicant')
        await button('Worker')
        await nav('Transactions')
        const picker = p.getByLabel('Preview profile')
        await picker.selectOption({ label: 'May Thiri' })
        await p
          .getByRole('heading', { name: 'Handmade Crochet Coasters' })
          .waitFor()
        await picker.selectOption({ label: 'Su Mon' })
        await p.getByText('No assigned work yet').waitFor()
        await nav('My Work')
        await p.getByText('not selected', { exact: true }).waitFor()
        await p.reload()
        await p.getByText('not selected', { exact: true }).waitFor()
        await button('Vendor')
        await nav('Transactions')
        const search = p.getByRole('searchbox')
        for (const [name, notes, paid] of [
          ['Nwe Ni', 'All 30 crochet coasters', true],
          ['Thandar Win', 'All five crochet tote bags', false],
          ['Khin Yadanar', 'All 15 crochet flowers', false],
        ]) {
          await button(paid ? 'Paid' : 'Submitted')
          await search.fill(name)
          await p.locator('summary').click()
          await p.getByText(notes, { exact: false }).waitFor()
          await p.getByText('View Finished Product').click()
          await p.getByRole('dialog').waitFor()
          await p.waitForFunction(
            () => document.querySelector('dialog[open] img')?.naturalWidth > 500
          )
          await check()
          await button('Close')
          if (paid)
            assert.equal(
              await p.getByText('Approve Work & Mark Paid').count(),
              0
            )
          if (name === 'Khin Yadanar') await button('Approve Work & Mark Paid')
          else await p.locator('summary').click()
        }
        await button('Worker')
        await picker.selectOption({ label: 'Khin Yadanar' })
        await nav('Transactions')
        await button('Paid')
        await p.getByRole('heading', { name: 'Crochet Flowers' }).waitFor()
        await p.getByText('View Details').click()
        await p.getByText('All 15 crochet flowers', { exact: false }).waitFor()
        await p.getByText('View Finished Product').waitFor()
        assert.deepEqual(errors, [])
        console.log(width, 'passed')
      } catch (e) {
        console.log(
          p.url(),
          errors,
          (await p.locator('main').innerText()).slice(0, 600)
        )
        throw e
      }
    }
  } finally {
    await browser.close()
  }
})()
