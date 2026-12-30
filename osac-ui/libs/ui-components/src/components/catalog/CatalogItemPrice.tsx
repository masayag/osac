import {
  DescriptionListDescription,
  DescriptionListGroup,
  DescriptionListTerm,
  Flex,
  FlexItem,
  Label,
} from '@patternfly/react-core';

import type { CatalogItemPricing } from '@osac/types';
import { CatalogPricingStatus } from '@osac/types';

import { useTranslation } from '../../hooks/useTranslation';
import {
  type Rational,
  deriveRateAmounts,
  formatDerivedCurrencyAmount,
  parseRate,
} from '../Billing/derivedRateAmounts';

const sumPerSecondAmounts = (amounts: readonly string[]): string | undefined => {
  if (amounts.length === 0) {
    return undefined;
  }

  const parsedAmounts: Rational[] = [];
  let scale = 0;
  for (const amount of amounts) {
    const parsed = parseRate(amount);
    if (!parsed) {
      return undefined;
    }

    parsedAmounts.push(parsed);
    scale = Math.max(scale, parsed.denominator.toString().length - 1);
  }

  const common = 10n ** BigInt(scale);
  const total = parsedAmounts.reduce(
    (sum, { numerator, denominator }) => sum + numerator * (common / denominator),
    0n,
  );
  const negative = total < 0n;
  const digits = (negative ? -total : total).toString().padStart(scale + 1, '0');
  const integer = scale === 0 ? digits : digits.slice(0, -scale);
  const fraction = scale === 0 ? '' : digits.slice(-scale).replace(/0+$/, '');

  return `${negative ? '-' : ''}${integer}${fraction ? `.${fraction}` : ''}`;
};

interface CatalogItemPriceProps {
  pricing?: CatalogItemPricing;
}

const CatalogItemPrice = ({ pricing }: CatalogItemPriceProps) => {
  const { t } = useTranslation();

  if (!pricing) {
    return null;
  }

  const isStale = pricing.status === CatalogPricingStatus.STALE;
  const isUnavailable = pricing.status === CatalogPricingStatus.UNAVAILABLE;
  const currencyCode = pricing.currencyCode ?? '';
  const summedRate =
    !isUnavailable &&
    (pricing.status === CatalogPricingStatus.CURRENT || isStale) &&
    pricing.components.every((component) => component.unit === 'second')
      ? sumPerSecondAmounts(pricing.components.map((component) => component.amount))
      : undefined;
  const derivedRate = summedRate === undefined ? undefined : deriveRateAmounts(summedRate);

  return (
    <DescriptionListGroup>
      <DescriptionListTerm>{t('Rate')}</DescriptionListTerm>
      <DescriptionListDescription>
        {!derivedRate ? (
          t('Rate unavailable')
        ) : (
          <Flex flexWrap={{ default: 'wrap' }} gap={{ default: 'gapXs' }}>
            <FlexItem>
              {t('{{hourly}}/hr · {{monthly}}/mo per instance', {
                hourly: formatDerivedCurrencyAmount(derivedRate.hourly, currencyCode),
                monthly: formatDerivedCurrencyAmount(derivedRate.monthly, currencyCode),
              })}
            </FlexItem>
            {isStale ? (
              <FlexItem>
                <Label color="orange" isCompact>
                  {t('Stale price')}
                </Label>
              </FlexItem>
            ) : null}
            {pricing.priceMayVary ? (
              <FlexItem>
                <Label color="orange" isCompact>
                  {t('Price may vary')}
                </Label>
              </FlexItem>
            ) : null}
          </Flex>
        )}
      </DescriptionListDescription>
    </DescriptionListGroup>
  );
};

export default CatalogItemPrice;
