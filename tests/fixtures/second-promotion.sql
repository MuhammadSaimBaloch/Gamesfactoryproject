-- Local Playwright data only. Exercise the multi-slide controls without
-- inventing a second published preorder in the AWS catalogue.
INSERT INTO products (id,slug,name,category_id,platform,product_type,active,updated_at)
VALUES ('ci-slide','ci-slide','Carousel test item','accessories','Test','accessory',1,'2000-01-01');
INSERT INTO product_variants(id,product_id,sku,name,price_pkr,available)
VALUES ('ci-slide-v','ci-slide','CI-SLIDE','Test item',0,1);
INSERT INTO product_details(product_id,sale_mode,preorder_slideshow,preorder_banner_key,preorder_headline)
VALUES ('ci-slide','preorder',1,'catalogue/dualsense-white.png','Second test promotion');
