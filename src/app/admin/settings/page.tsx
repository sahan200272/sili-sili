import type { Metadata } from "next";
import { asc, sql } from "drizzle-orm";
import { Download } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDb, schema } from "@/db";
import { PageHeader, Panel } from "@/components/ui";
import { SHOP } from "@/config/shop";
import { Categories, PasswordForm } from "./settings-forms";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const isOwner = user.role === "owner";
  const cats = isOwner
    ? await getDb()
        .select({
          id: schema.categories.id,
          name: schema.categories.name,
          count: sql<number>`(select count(*) from "products" "p" where "p"."category_id" = "categories"."id")`,
        })
        .from(schema.categories)
        .orderBy(asc(schema.categories.sortOrder), asc(schema.categories.name))
    : [];

  return (
    <>
      <PageHeader title="Settings" subtitle={`Logged in as ${user.name} (${user.username})`} />
      <div className="grid gap-6 lg:grid-cols-2">
        {isOwner && (
          <Panel>
            <h2 className="text-lg font-semibold">Backup</h2>
            <p className="mt-1 text-muted">
              Download a copy of everything once a week and keep it on your phone or Google Drive. Cloudflare also keeps 7 days of
              history you can restore from.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <a
                href="/admin/backup?format=json"
                className="inline-flex min-h-11 items-center gap-2 rounded-field bg-retail px-4 font-semibold text-white hover:bg-retail-deep"
              >
                <Download className="size-5" aria-hidden /> Full backup
              </a>
              <a
                href="/admin/backup?format=csv"
                className="inline-flex min-h-11 items-center gap-2 rounded-field border border-line-strong bg-surface px-4 font-semibold hover:bg-paper"
              >
                <Download className="size-5" aria-hidden /> Sales for Excel
              </a>
              <a
                href="/admin/backup?format=products"
                className="inline-flex min-h-11 items-center gap-2 rounded-field border border-line-strong bg-surface px-4 font-semibold hover:bg-paper"
              >
                <Download className="size-5" aria-hidden /> Products for Excel
              </a>
            </div>
          </Panel>
        )}
        {isOwner && (
          <Panel>
            <h2 className="mb-3 text-lg font-semibold">Product categories</h2>
            <Categories list={cats} />
          </Panel>
        )}
        <Panel>
          <h2 className="mb-3 text-lg font-semibold">Change password</h2>
          <PasswordForm />
        </Panel>
        <Panel>
          <h2 className="text-lg font-semibold">Shop details</h2>
          <p className="mt-1 text-muted">
            The shop name, phone and address on the public page and bills are set in the file <code>src/config/shop.ts</code>.
          </p>
          <dl className="mt-3 space-y-1 text-sm">
            <div>
              <dt className="inline text-muted">Name: </dt>
              <dd className="inline">{SHOP.name}</dd>
            </div>
            <div>
              <dt className="inline text-muted">Phone: </dt>
              <dd className="inline">{SHOP.phone_1 || "not set"}</dd>
            </div>
            <div>
              <dt className="inline text-muted">Phone: </dt>
              <dd className="inline">{SHOP.phone_2 || "not set"}</dd>
            </div>
            <div>
              <dt className="inline text-muted">Address: </dt>
              <dd className="inline">{SHOP.address || "not set"}</dd>
            </div>
          </dl>
        </Panel>
      </div>
    </>
  );
}
