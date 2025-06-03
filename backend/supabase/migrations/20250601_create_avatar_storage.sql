-- RLS policies for user-profile-photo storage bucket
-- (Bucket already exists, just adding policies)

-- Allow authenticated users to upload their own avatars
CREATE POLICY "Users can upload their own avatars"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'user-profile-photo' 
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Allow authenticated users to view all avatars (since they're public)
CREATE POLICY "Anyone can view avatars"
ON storage.objects
FOR SELECT
TO authenticated
USING (bucket_id = 'user-profile-photo');

-- Allow users to delete their own avatars
CREATE POLICY "Users can delete their own avatars"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'user-profile-photo' 
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Allow users to update their own avatars
CREATE POLICY "Users can update their own avatars"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'user-profile-photo' 
  AND (storage.foldername(name))[1] = auth.uid()::text
); 