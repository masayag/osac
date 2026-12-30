import type { ReactNode } from 'react';
import { create } from '@bufbuild/protobuf';
import { DescriptionList } from '@patternfly/react-core';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  type CatalogItemPricing,
  CatalogItemPricingSchema,
  CatalogPriceComponentSchema,
  CatalogPricingStatus,
} from '@osac/types';

import CatalogItemPrice from './CatalogItemPrice';
import { renderWithProviders } from '../../test-utils/TestProviders';

const DescriptionListHarness = ({ children }: { children: ReactNode }) => (
  <DescriptionList isCompact>{children}</DescriptionList>
);

const makePricing = (
  status: CatalogPricingStatus,
  overrides: Partial<
    Pick<CatalogItemPricing, 'components' | 'currencyCode' | 'priceMayVary' | 'asOf'>
  > = {},
) =>
  create(CatalogItemPricingSchema, {
    status,
    currencyCode: 'USD',
    components: [
      create(CatalogPriceComponentSchema, {
        id: 'private-rate-component-id',
        attribute: 'compute',
        amount: '0.0011805555555555556',
        unit: 'second',
        description: 'Compute',
      }),
    ],
    priceMayVary: false,
    asOf: { seconds: BigInt(Date.UTC(2026, 11, 23) / 1000), nanos: 0 },
    ...overrides,
  });

const makeComponent = (amount: string, unit = 'second') =>
  create(CatalogPriceComponentSchema, {
    id: 'private-rate-component-id',
    attribute: 'compute',
    amount,
    unit,
    description: 'Compute',
  });

describe('CatalogItemPrice', () => {
  it('renders one summed current rate with derived hourly and monthly amounts', () => {
    const pricing = makePricing(CatalogPricingStatus.CURRENT, {
      components: [
        create(CatalogPriceComponentSchema, {
          id: 'private-rate-component-id',
          attribute: 'compute',
          amount: '0.0011805555555555556',
          unit: 'second',
          description: 'Compute',
        }),
        create(CatalogPriceComponentSchema, {
          id: 'private-disk-component-id',
          attribute: 'disk',
          amount: '0.0002777777777777778',
          unit: 'second',
          description: 'Storage',
        }),
      ],
      priceMayVary: true,
    });

    const { container } = renderWithProviders(
      <DescriptionListHarness>
        <CatalogItemPrice pricing={pricing} />
      </DescriptionListHarness>,
    );

    expect(screen.getByText('Rate')).toBeInTheDocument();
    expect(screen.getByText('$5.25/hr · $3,833/mo per instance')).toBeInTheDocument();
    expect(container).not.toHaveTextContent('Compute');
    expect(container).not.toHaveTextContent('Storage');
    expect(container).not.toHaveTextContent('0.0011805555555555556');
    expect(container).not.toHaveTextContent('0.0002777777777777778');
    expect(screen.queryByText(/From provider/)).not.toBeInTheDocument();
    expect(screen.queryByText('OSAC-derived, 730-hour month')).not.toBeInTheDocument();
    expect(screen.queryByText('Provider-configured service rate')).not.toBeInTheDocument();
    expect(screen.getByText('Price may vary')).toBeInTheDocument();
    expect(container).not.toHaveTextContent('private-rate-component-id');
    expect(container).not.toHaveTextContent('private-disk-component-id');
    expect(container).not.toHaveTextContent(/contract price/i);
  });

  it('sums decimal component amounts exactly before deriving the displayed rates', () => {
    const pricing = makePricing(CatalogPricingStatus.CURRENT, {
      components: [
        makeComponent('10000000000000000.0000027777777777777778'),
        makeComponent('-10000000000000000'),
      ],
    });
    renderWithProviders(
      <DescriptionListHarness>
        <CatalogItemPrice pricing={pricing} />
      </DescriptionListHarness>,
    );

    expect(screen.getByText('$0.01/hr · $7/mo per instance')).toBeInTheDocument();
  });

  it('shows retained rates with a stale indicator but does not present them as current', () => {
    renderWithProviders(
      <DescriptionListHarness>
        <CatalogItemPrice pricing={makePricing(CatalogPricingStatus.STALE)} />
      </DescriptionListHarness>,
    );

    expect(screen.getByText('Stale price')).toBeInTheDocument();
    expect(screen.getByText('$4.25/hr · $3,103/mo per instance')).toBeInTheDocument();
    expect(screen.queryByText(/Previously confirmed by provider/)).not.toBeInTheDocument();
    expect(screen.queryByText(/From provider ·/)).not.toBeInTheDocument();
  });

  it('shows unavailable without rendering component amounts', () => {
    const pricing = makePricing(CatalogPricingStatus.UNAVAILABLE);
    renderWithProviders(
      <DescriptionListHarness>
        <CatalogItemPrice pricing={pricing} />
      </DescriptionListHarness>,
    );

    expect(screen.getByText('Rate unavailable')).toBeInTheDocument();
    expect(screen.queryByText(/Compute ·/)).not.toBeInTheDocument();
    expect(screen.queryByText(/0\.001180555/)).not.toBeInTheDocument();
    expect(screen.queryByText('$4.25/hr')).not.toBeInTheDocument();
    expect(screen.queryByText('From provider')).not.toBeInTheDocument();
  });

  it('renders a zero-priced component rather than treating it as absent', () => {
    const pricing = makePricing(CatalogPricingStatus.CURRENT, {
      components: [
        create(CatalogPriceComponentSchema, {
          id: 'zero-rate-component-id',
          attribute: 'compute',
          amount: '0',
          unit: 'second',
          description: 'Free tier',
        }),
      ],
    });
    renderWithProviders(
      <DescriptionListHarness>
        <CatalogItemPrice pricing={pricing} />
      </DescriptionListHarness>,
    );

    expect(screen.getByText('$0.00/hr · $0/mo per instance')).toBeInTheDocument();
  });

  it.each([
    {
      description: 'a non-second component',
      components: [makeComponent('0.001'), makeComponent('0.002', 'hour')],
    },
    { description: 'an unparsable amount', components: [makeComponent('not-a-decimal')] },
    { description: 'an empty component list', components: [] },
  ])('shows no partial amount when there is $description', ({ components }) => {
    const pricing = makePricing(CatalogPricingStatus.CURRENT, { components });
    const { container } = renderWithProviders(
      <DescriptionListHarness>
        <CatalogItemPrice pricing={pricing} />
      </DescriptionListHarness>,
    );

    expect(screen.getByText('Rate unavailable')).toBeInTheDocument();
    expect(container).not.toHaveTextContent(/\$\d[\d,]*(\.\d+)?\/(hr|mo)/);
    expect(container).not.toHaveTextContent('From provider');
  });

  it('renders nothing when pricing is absent', () => {
    renderWithProviders(
      <DescriptionListHarness>
        <CatalogItemPrice />
      </DescriptionListHarness>,
    );

    expect(screen.queryByText('Rate')).not.toBeInTheDocument();
  });
});
