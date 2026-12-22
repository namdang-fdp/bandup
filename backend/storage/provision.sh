#!/bin/sh
# Creates the private bucket, the application user and the cleanup rule. Safe to run again.
set -eu

mc alias set store "$MINIO_URL" "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD" >/dev/null
mc mb --ignore-existing "store/$STORAGE_BUCKET"

# No list permission: the application always knows the key it wants.
policy=$(mktemp)
cat >"$policy" <<JSON
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"],
      "Resource": ["arn:aws:s3:::$STORAGE_BUCKET/*"]
    }
  ]
}
JSON
mc admin policy create store "$STORAGE_BUCKET" "$policy"
rm "$policy"
mc admin user add store "$STORAGE_ACCESS_KEY" "$STORAGE_SECRET_KEY"
mc admin policy attach store "$STORAGE_BUCKET" --user "$STORAGE_ACCESS_KEY"

# Uploads that were never promoted. ObjectStorage writes them under tmp/.
mc ilm import "store/$STORAGE_BUCKET" <<JSON
{
  "Rules": [
    {
      "ID": "expire-uploads",
      "Status": "Enabled",
      "Filter": { "Prefix": "tmp/" },
      "Expiration": { "Days": 1 }
    }
  ]
}
JSON
