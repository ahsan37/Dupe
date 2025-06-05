-- Remove AI Models table and related database objects

-- Drop any existing functions that reference ai_models table
DROP FUNCTION IF EXISTS update_ai_model_with_graphlit_id(text, text);
DROP FUNCTION IF EXISTS create_ai_model(text, text, text, text, text, text, numeric, numeric, integer, text, text, boolean);
DROP FUNCTION IF EXISTS update_ai_model(text, text, text, text, text, text, text, numeric, numeric, integer, text, text, boolean, boolean);

-- Drop any triggers on ai_models table
DROP TRIGGER IF EXISTS handle_updated_at ON ai_models;

-- Drop the ai_models table
DROP TABLE IF EXISTS ai_models;

-- Remove any related policies (if they exist)
-- Note: These may not exist depending on your setup
DROP POLICY IF EXISTS "Users can view ai_models for their dupes" ON ai_models;
DROP POLICY IF EXISTS "Users can create ai_models for their dupes" ON ai_models;
DROP POLICY IF EXISTS "Users can update ai_models for their dupes" ON ai_models;
DROP POLICY IF EXISTS "Users can delete ai_models for their dupes" ON ai_models; 