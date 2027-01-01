-- Enforce tenant ownership at the database boundary, not only in API queries.
-- The pre-migration integrity audit on the preview branch found zero cross-tenant
-- references for every relation covered below.

CREATE OR REPLACE FUNCTION boutika_assert_child_org_matches_parent()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  child_org text;
  parent_id text;
  parent_org text;
BEGIN
  child_org := to_jsonb(NEW) ->> TG_ARGV[0];
  parent_id := to_jsonb(NEW) ->> TG_ARGV[2];
  IF parent_id IS NULL THEN
    RETURN NEW;
  END IF;

  EXECUTE format(
    'SELECT "organizationId"::text FROM %I WHERE "id"::text = $1',
    TG_ARGV[1]
  ) INTO parent_org USING parent_id;

  IF parent_org IS NULL OR child_org IS DISTINCT FROM parent_org THEN
    RAISE EXCEPTION 'BOUTIKA_TENANT_INTEGRITY: %.% is not owned by organization %',
      TG_TABLE_NAME, TG_ARGV[2], child_org
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION boutika_assert_two_parents_share_org()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  first_id text;
  second_id text;
  first_org text;
  second_org text;
BEGIN
  first_id := to_jsonb(NEW) ->> TG_ARGV[0];
  second_id := to_jsonb(NEW) ->> TG_ARGV[2];
  IF first_id IS NULL OR second_id IS NULL THEN
    RETURN NEW;
  END IF;

  EXECUTE format(
    'SELECT "organizationId"::text FROM %I WHERE "id"::text = $1',
    TG_ARGV[1]
  ) INTO first_org USING first_id;
  EXECUTE format(
    'SELECT "organizationId"::text FROM %I WHERE "id"::text = $1',
    TG_ARGV[3]
  ) INTO second_org USING second_id;

  IF first_org IS NULL OR second_org IS NULL OR first_org IS DISTINCT FROM second_org THEN
    RAISE EXCEPTION 'BOUTIKA_TENANT_INTEGRITY: references on %.% and %.% belong to different organizations',
      TG_TABLE_NAME, TG_ARGV[0], TG_ARGV[2], TG_ARGV[3]
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

-- Rows carrying organizationId and one tenant-owned parent.
CREATE TRIGGER boutika_stock_movement_product_org
BEFORE INSERT OR UPDATE OF "organizationId", "productId" ON "StockMovement"
FOR EACH ROW EXECUTE FUNCTION boutika_assert_child_org_matches_parent('organizationId', 'Product', 'productId');

CREATE TRIGGER boutika_sync_operation_device_org
BEFORE INSERT OR UPDATE OF "organizationId", "deviceId" ON "SyncOperation"
FOR EACH ROW EXECUTE FUNCTION boutika_assert_child_org_matches_parent('organizationId', 'Device', 'deviceId');

CREATE TRIGGER boutika_sync_cursor_device_org
BEFORE INSERT OR UPDATE OF "organizationId", "deviceId" ON "SyncCursor"
FOR EACH ROW EXECUTE FUNCTION boutika_assert_child_org_matches_parent('organizationId', 'Device', 'deviceId');

CREATE TRIGGER boutika_payment_sale_org
BEFORE INSERT OR UPDATE OF "organizationId", "saleId" ON "Payment"
FOR EACH ROW EXECUTE FUNCTION boutika_assert_child_org_matches_parent('organizationId', 'Sale', 'saleId');

CREATE TRIGGER boutika_payment_customer_org
BEFORE INSERT OR UPDATE OF "organizationId", "customerId" ON "Payment"
FOR EACH ROW EXECUTE FUNCTION boutika_assert_child_org_matches_parent('organizationId', 'Customer', 'customerId');

CREATE TRIGGER boutika_purchase_payment_purchase_org
BEFORE INSERT OR UPDATE OF "organizationId", "purchaseId" ON "PurchasePayment"
FOR EACH ROW EXECUTE FUNCTION boutika_assert_child_org_matches_parent('organizationId', 'Purchase', 'purchaseId');

CREATE TRIGGER boutika_cash_transaction_session_org
BEFORE INSERT OR UPDATE OF "organizationId", "sessionId" ON "CashTransaction"
FOR EACH ROW EXECUTE FUNCTION boutika_assert_child_org_matches_parent('organizationId', 'CashSession', 'sessionId');

CREATE TRIGGER boutika_cash_transaction_actor_org
BEFORE INSERT OR UPDATE OF "organizationId", "actorUserId" ON "CashTransaction"
FOR EACH ROW EXECUTE FUNCTION boutika_assert_child_org_matches_parent('organizationId', 'User', 'actorUserId');

CREATE TRIGGER boutika_sale_customer_org
BEFORE INSERT OR UPDATE OF "organizationId", "customerId" ON "Sale"
FOR EACH ROW EXECUTE FUNCTION boutika_assert_child_org_matches_parent('organizationId', 'Customer', 'customerId');

CREATE TRIGGER boutika_purchase_supplier_org
BEFORE INSERT OR UPDATE OF "organizationId", "supplierId" ON "Purchase"
FOR EACH ROW EXECUTE FUNCTION boutika_assert_child_org_matches_parent('organizationId', 'Supplier', 'supplierId');

CREATE TRIGGER boutika_invoice_sale_org
BEFORE INSERT OR UPDATE OF "organizationId", "saleId" ON "Invoice"
FOR EACH ROW EXECUTE FUNCTION boutika_assert_child_org_matches_parent('organizationId', 'Sale', 'saleId');

CREATE TRIGGER boutika_invoice_customer_org
BEFORE INSERT OR UPDATE OF "organizationId", "customerId" ON "Invoice"
FOR EACH ROW EXECUTE FUNCTION boutika_assert_child_org_matches_parent('organizationId', 'Customer', 'customerId');

CREATE TRIGGER boutika_requisition_requester_org
BEFORE INSERT OR UPDATE OF "organizationId", "requestedById" ON "Requisition"
FOR EACH ROW EXECUTE FUNCTION boutika_assert_child_org_matches_parent('organizationId', 'User', 'requestedById');

CREATE TRIGGER boutika_requisition_approver_org
BEFORE INSERT OR UPDATE OF "organizationId", "approvedById" ON "Requisition"
FOR EACH ROW EXECUTE FUNCTION boutika_assert_child_org_matches_parent('organizationId', 'User', 'approvedById');

CREATE TRIGGER boutika_product_category_org
BEFORE INSERT OR UPDATE OF "organizationId", "categoryId" ON "Product"
FOR EACH ROW EXECUTE FUNCTION boutika_assert_child_org_matches_parent('organizationId', 'Category', 'categoryId');

CREATE TRIGGER boutika_device_user_org
BEFORE INSERT OR UPDATE OF "organizationId", "userId" ON "Device"
FOR EACH ROW EXECUTE FUNCTION boutika_assert_child_org_matches_parent('organizationId', 'User', 'userId');

CREATE TRIGGER boutika_device_license_org
BEFORE INSERT OR UPDATE OF "organizationId", "licenseId" ON "Device"
FOR EACH ROW EXECUTE FUNCTION boutika_assert_child_org_matches_parent('organizationId', 'License', 'licenseId');

CREATE TRIGGER boutika_audit_actor_org
BEFORE INSERT OR UPDATE OF "organizationId", "actorUserId" ON "AuditLog"
FOR EACH ROW EXECUTE FUNCTION boutika_assert_child_org_matches_parent('organizationId', 'User', 'actorUserId');

CREATE TRIGGER boutika_notification_recipient_org
BEFORE INSERT OR UPDATE OF "organizationId", "recipientId" ON "Notification"
FOR EACH ROW EXECUTE FUNCTION boutika_assert_child_org_matches_parent('organizationId', 'User', 'recipientId');

CREATE TRIGGER boutika_notification_actor_org
BEFORE INSERT OR UPDATE OF "organizationId", "actorId" ON "Notification"
FOR EACH ROW EXECUTE FUNCTION boutika_assert_child_org_matches_parent('organizationId', 'User', 'actorId');

CREATE TRIGGER boutika_cash_session_opener_org
BEFORE INSERT OR UPDATE OF "organizationId", "openedById" ON "CashSession"
FOR EACH ROW EXECUTE FUNCTION boutika_assert_child_org_matches_parent('organizationId', 'User', 'openedById');

CREATE TRIGGER boutika_proforma_creator_org
BEFORE INSERT OR UPDATE OF "organizationId", "createdById" ON "ProForma"
FOR EACH ROW EXECUTE FUNCTION boutika_assert_child_org_matches_parent('organizationId', 'User', 'createdById');

CREATE TRIGGER boutika_purchase_order_creator_org
BEFORE INSERT OR UPDATE OF "organizationId", "createdById" ON "PurchaseOrder"
FOR EACH ROW EXECUTE FUNCTION boutika_assert_child_org_matches_parent('organizationId', 'User', 'createdById');

-- Child rows without their own organizationId must link parents from one tenant.
CREATE TRIGGER boutika_sale_item_tenant_org
BEFORE INSERT OR UPDATE OF "saleId", "productId" ON "SaleItem"
FOR EACH ROW EXECUTE FUNCTION boutika_assert_two_parents_share_org('saleId', 'Sale', 'productId', 'Product');

CREATE TRIGGER boutika_purchase_item_tenant_org
BEFORE INSERT OR UPDATE OF "purchaseId", "productId" ON "PurchaseItem"
FOR EACH ROW EXECUTE FUNCTION boutika_assert_two_parents_share_org('purchaseId', 'Purchase', 'productId', 'Product');

CREATE TRIGGER boutika_invoice_item_tenant_org
BEFORE INSERT OR UPDATE OF "invoiceId", "productId" ON "InvoiceItem"
FOR EACH ROW EXECUTE FUNCTION boutika_assert_two_parents_share_org('invoiceId', 'Invoice', 'productId', 'Product');

CREATE TRIGGER boutika_requisition_item_tenant_org
BEFORE INSERT OR UPDATE OF "requisitionId", "productId" ON "RequisitionItem"
FOR EACH ROW EXECUTE FUNCTION boutika_assert_two_parents_share_org('requisitionId', 'Requisition', 'productId', 'Product');

CREATE TRIGGER boutika_journal_line_tenant_org
BEFORE INSERT OR UPDATE OF "entryId", "accountId" ON "JournalLine"
FOR EACH ROW EXECUTE FUNCTION boutika_assert_two_parents_share_org('entryId', 'JournalEntry', 'accountId', 'LedgerAccount');

CREATE TRIGGER boutika_user_role_tenant_org
BEFORE INSERT OR UPDATE OF "userId", "roleId" ON "UserRole"
FOR EACH ROW EXECUTE FUNCTION boutika_assert_two_parents_share_org('userId', 'User', 'roleId', 'Role');
