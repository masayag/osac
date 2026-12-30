import { create } from '@bufbuild/protobuf';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import {
  BareMetalInstanceCatalogItemSchema,
  CatalogPricingStatus,
  ClusterCatalogItemSchema,
  ComputeInstanceCatalogItemSchema,
} from '@osac/types';

import CatalogItemCard from './CatalogItemCard';
import { makeComponent, makePricing } from '../../test-utils/catalogItemPricingFixture';
import { renderWithProviders } from '../../test-utils/TestProviders';

const resourceLookups = {
  diskImages: [],
  computeInstanceTypes: [],
  bareMetalInstanceTypes: [],
  clusterVersions: [],
};

describe('CatalogItemCard pricing', () => {
  it('shows pricing for a VM catalog card', () => {
    const item = create(ComputeInstanceCatalogItemSchema, {
      id: 'vm-item',
      metadata: { name: 'vm-item', tenant: 'tenant-a' },
      title: 'VM item',
      published: true,
      pricing: makePricing(CatalogPricingStatus.CURRENT, {
        components: [makeComponent('0.0011805555555555556')],
      }),
    });

    renderWithProviders(
      <CatalogItemCard
        item={item}
        selection={{ selected: false, onSelect: () => undefined }}
        resourceLookups={resourceLookups}
      />,
    );

    expect(screen.getByText('Rate')).toBeInTheDocument();
    expect(screen.getByText('$4.25/hr · $3,103/mo per instance')).toBeInTheDocument();
    expect(screen.queryByText('private-rate-component-id')).not.toBeInTheDocument();
  });

  it('keeps bare-metal catalog cards without pricing', () => {
    const item = create(BareMetalInstanceCatalogItemSchema, {
      id: 'bare-metal-item',
      metadata: { name: 'bare-metal-item', tenant: 'tenant-a' },
      title: 'Bare metal item',
      published: true,
    });

    renderWithProviders(
      <CatalogItemCard
        item={item}
        selection={{ selected: false, onSelect: () => undefined }}
        resourceLookups={resourceLookups}
      />,
    );

    expect(screen.queryByText('Rate')).not.toBeInTheDocument();
    expect(screen.queryByText('Rate unavailable')).not.toBeInTheDocument();
  });

  it('shows pricing for a cluster catalog card', () => {
    const item = create(ClusterCatalogItemSchema, {
      id: 'cluster-item',
      metadata: { name: 'cluster-item', tenant: 'tenant-a' },
      title: 'Cluster item',
      published: true,
      pricing: makePricing(CatalogPricingStatus.CURRENT, {
        components: [makeComponent('0.001')],
      }),
    });

    renderWithProviders(
      <CatalogItemCard
        item={item}
        selection={{ selected: false, onSelect: () => undefined }}
        resourceLookups={resourceLookups}
      />,
    );

    expect(screen.getByText('$3.60/hr · $2,628/mo per instance')).toBeInTheDocument();
    expect(screen.queryByText('private-rate-component-id')).not.toBeInTheDocument();
  });
});
