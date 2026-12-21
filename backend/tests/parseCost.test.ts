import { describe, expect, it } from 'vitest';
import { parseCostPrice } from '../src/utils/parseCost';

describe('parseCostPrice', () => {
  it.each([
    ['Cost: 450', 450],
    ['cost 1,200', 1200],
    ['COST PRICE - ₹ 799.50', 799.5],
    ['CP ₹450', 450],
    ['Rs.350 only', 350],
    ['₹ 999', 999],
    ['lagat 300', 300],
    ['Buying price: Rs 650', 650],
    ['450', 450],
    ['450/-', 450],
    ['Red kurti, size M. Cost: 420. Need quick sale', 420],
  ])('parses %j -> %d', (input, expected) => {
    expect(parseCostPrice(input)).toBe(expected);
  });

  it.each([[''], [null], [undefined], ['nice kurti'], ['cost: abc'], ['Cost: 0']])('returns null for %j', (input) => {
    expect(parseCostPrice(input as string)).toBeNull();
  });
});
