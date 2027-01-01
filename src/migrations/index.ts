import * as migration_20261220_205507_init from './20261220_205507_init';
import * as migration_20261220_221723_drop_reminder_claim from './20261220_221723_drop_reminder_claim';
import * as migration_20261221_183843_cancellation_progress from './20261221_183843_cancellation_progress';
import * as migration_20261221_185217_checkout_release_progress from './20261221_185217_checkout_release_progress';
import * as migration_20261221_191306_hold_ownership from './20261221_191306_hold_ownership';
import * as migration_20261222_183042_brand_details from './20261222_183042_brand_details';
import * as migration_20261222_191931_shipments from './20261222_191931_shipments';
import * as migration_20261226_154249_disable_versions from './20261226_154249_disable_versions';
import * as migration_20261226_160555_nested_categories from './20261226_160555_nested_categories';
import * as migration_20261226_182939_articles from './20261226_182939_articles';
import * as migration_20261226_191057_customers from './20261226_191057_customers';
import * as migration_20261226_222509_checkout_address from './20261226_222509_checkout_address';
import * as migration_20261227_045250_globals from './20261227_045250_globals';
import * as migration_20261227_124222_subscribers from './20261227_124222_subscribers';
import * as migration_20261227_130608_drop_announcements from './20261227_130608_drop_announcements';
import * as migration_20261227_180000_breadcrumb_urls from './20261227_180000_breadcrumb_urls';
import * as migration_20261227_195001_search_keywords from './20261227_195001_search_keywords';
import * as migration_20261227_200000_shop_category_urls from './20261227_200000_shop_category_urls';
import * as migration_20261229_220700_seo_meta from './20261229_220700_seo_meta';
import * as migration_20261231_072423_withdrawals_from_customers from './20261231_072423_withdrawals_from_customers';
import * as migration_20261231_100722_shipping_zone_active from './20261231_100722_shipping_zone_active';
import * as migration_20261231_110100_conversations from './20261231_110100_conversations';
import * as migration_20261231_110200_knowledge from './20261231_110200_knowledge';
import * as migration_20261231_110300_assistant from './20261231_110300_assistant';
import * as migration_20270101_131138_checkout_release_index from './20270101_131138_checkout_release_index';
import * as migration_20270101_131140_data_versions from './20270101_131140_data_versions';
import * as migration_20270101_133541_measurement_names from './20270101_133541_measurement_names';
import * as migration_20270101_145759_customer_addresses from './20270101_145759_customer_addresses';

export const migrations = [
  {
    up: migration_20261220_205507_init.up,
    down: migration_20261220_205507_init.down,
    name: '20261220_205507_init',
  },
  {
    up: migration_20261220_221723_drop_reminder_claim.up,
    down: migration_20261220_221723_drop_reminder_claim.down,
    name: '20261220_221723_drop_reminder_claim',
  },
  {
    up: migration_20261221_183843_cancellation_progress.up,
    down: migration_20261221_183843_cancellation_progress.down,
    name: '20261221_183843_cancellation_progress',
  },
  {
    up: migration_20261221_185217_checkout_release_progress.up,
    down: migration_20261221_185217_checkout_release_progress.down,
    name: '20261221_185217_checkout_release_progress',
  },
  {
    up: migration_20261221_191306_hold_ownership.up,
    down: migration_20261221_191306_hold_ownership.down,
    name: '20261221_191306_hold_ownership',
  },
  {
    up: migration_20261222_183042_brand_details.up,
    down: migration_20261222_183042_brand_details.down,
    name: '20261222_183042_brand_details',
  },
  {
    up: migration_20261222_191931_shipments.up,
    down: migration_20261222_191931_shipments.down,
    name: '20261222_191931_shipments',
  },
  {
    up: migration_20261226_154249_disable_versions.up,
    down: migration_20261226_154249_disable_versions.down,
    name: '20261226_154249_disable_versions',
  },
  {
    up: migration_20261226_160555_nested_categories.up,
    down: migration_20261226_160555_nested_categories.down,
    name: '20261226_160555_nested_categories',
  },
  {
    up: migration_20261226_182939_articles.up,
    down: migration_20261226_182939_articles.down,
    name: '20261226_182939_articles',
  },
  {
    up: migration_20261226_191057_customers.up,
    down: migration_20261226_191057_customers.down,
    name: '20261226_191057_customers',
  },
  {
    up: migration_20261226_222509_checkout_address.up,
    down: migration_20261226_222509_checkout_address.down,
    name: '20261226_222509_checkout_address',
  },
  {
    up: migration_20261227_045250_globals.up,
    down: migration_20261227_045250_globals.down,
    name: '20261227_045250_globals',
  },
  {
    up: migration_20261227_124222_subscribers.up,
    down: migration_20261227_124222_subscribers.down,
    name: '20261227_124222_subscribers',
  },
  {
    up: migration_20261227_130608_drop_announcements.up,
    down: migration_20261227_130608_drop_announcements.down,
    name: '20261227_130608_drop_announcements',
  },
  {
    up: migration_20261227_180000_breadcrumb_urls.up,
    down: migration_20261227_180000_breadcrumb_urls.down,
    name: '20261227_180000_breadcrumb_urls',
  },
  {
    up: migration_20261227_195001_search_keywords.up,
    down: migration_20261227_195001_search_keywords.down,
    name: '20261227_195001_search_keywords',
  },
  {
    up: migration_20261227_200000_shop_category_urls.up,
    down: migration_20261227_200000_shop_category_urls.down,
    name: '20261227_200000_shop_category_urls',
  },
  {
    up: migration_20261229_220700_seo_meta.up,
    down: migration_20261229_220700_seo_meta.down,
    name: '20261229_220700_seo_meta',
  },
  {
    up: migration_20261231_072423_withdrawals_from_customers.up,
    down: migration_20261231_072423_withdrawals_from_customers.down,
    name: '20261231_072423_withdrawals_from_customers',
  },
  {
    up: migration_20261231_100722_shipping_zone_active.up,
    down: migration_20261231_100722_shipping_zone_active.down,
    name: '20261231_100722_shipping_zone_active',
  },
  {
    up: migration_20261231_110100_conversations.up,
    down: migration_20261231_110100_conversations.down,
    name: '20261231_110100_conversations',
  },
  {
    up: migration_20261231_110200_knowledge.up,
    down: migration_20261231_110200_knowledge.down,
    name: '20261231_110200_knowledge',
  },
  {
    up: migration_20261231_110300_assistant.up,
    down: migration_20261231_110300_assistant.down,
    name: '20261231_110300_assistant',
  },
  {
    up: migration_20270101_131138_checkout_release_index.up,
    down: migration_20270101_131138_checkout_release_index.down,
    name: '20270101_131138_checkout_release_index',
  },
  {
    up: migration_20270101_131140_data_versions.up,
    down: migration_20270101_131140_data_versions.down,
    name: '20270101_131140_data_versions',
  },
  {
    up: migration_20270101_133541_measurement_names.up,
    down: migration_20270101_133541_measurement_names.down,
    name: '20270101_133541_measurement_names',
  },
  {
    up: migration_20270101_145759_customer_addresses.up,
    down: migration_20270101_145759_customer_addresses.down,
    name: '20270101_145759_customer_addresses'
  },
];
