-- Each KB knows its Graphlit collection ID
alter table knowledge_bases
  add column graphlit_collection_id uuid;

-- Each item stores its Graphlit content GUID
alter table knowledge_items
  add column graphlit_content_id uuid;