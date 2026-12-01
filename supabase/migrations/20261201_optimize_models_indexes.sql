create index if not exists idx_studio_models_user_created
  on public.studio_models (user_id, created_at desc);

create index if not exists idx_studio_model_styles_user_order
  on public.studio_model_styles (user_id, sort_order asc);