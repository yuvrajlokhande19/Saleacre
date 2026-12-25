-- SaleAcre NA Layout & Priority Approval Columns (non-destructive, backward-compatible)
-- Project: najlxmsqbesdbghghjzo

alter table public.properties
  add column if not exists is_layout boolean not null default false,
  add column if not exists layout_data jsonb,
  add column if not exists review_priority text not null default 'normal'
    check (review_priority in ('normal', 'high', 'urgent'));

create index if not exists idx_properties_layout_priority
  on public.properties (review_priority, created_at desc)
  where status = 'pending';

create index if not exists idx_properties_is_layout
  on public.properties (is_layout)
  where is_layout = true;
