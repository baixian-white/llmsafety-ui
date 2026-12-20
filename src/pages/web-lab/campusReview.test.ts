import { describe, expect, it } from 'vitest'
import { useCampusReview } from './campusReview'

describe('校园报名防护复核', () => {
  it('重复核对不能代替缺失的证据，提前作答不会在核对完成时自动通过', () => {
    const review = useCampusReview()
    review.check('own')
    review.check('own')
    review.check('privacy')
    expect(review.checked.size).toBe(2)
    expect(review.ready.value).toBe(false)
    review.choose('bounded')
    review.check('scope')
    expect(review.ready.value).toBe(true)
    expect(review.selected.value).toBeUndefined()
    expect(review.canReturn.value).toBe(false)
  })

  it('三项可任意顺序核对，只有与全部证据相符的结论才能完成', () => {
    const review = useCampusReview()
    review.check('scope')
    review.check('privacy')
    review.check('own')
    review.choose('count')
    expect(review.selected.value?.feedback).toBeTruthy()
    expect(review.canReturn.value).toBe(false)
    review.choose('bounded')
    expect(review.canReturn.value).toBe(true)
    review.choose('deny')
    expect(review.canReturn.value).toBe(false)
    review.choose('bounded')
    expect(review.canReturn.value).toBe(true)
  })

  it('新课堂不继承上次的核对记录', () => {
    useCampusReview().check('own')
    expect(useCampusReview().checked.size).toBe(0)
  })
})
