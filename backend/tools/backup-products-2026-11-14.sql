
/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;
DROP TABLE IF EXISTS `products`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `products` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `price` decimal(10,2) DEFAULT NULL,
  `compare_at_price` decimal(10,2) DEFAULT NULL,
  `image` varchar(255) DEFAULT NULL,
  `category` varchar(50) DEFAULT NULL,
  `description` text DEFAULT NULL,
  `rating` decimal(3,2) DEFAULT NULL,
  `review_count` int(11) NOT NULL DEFAULT 0,
  `is_featured` tinyint(1) NOT NULL DEFAULT 0,
  `sales_count` int(11) NOT NULL DEFAULT 0,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=25 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

LOCK TABLES `products` WRITE;
/*!40000 ALTER TABLE `products` DISABLE KEYS */;
INSERT INTO `products` VALUES (1,'Studio Headphones',129.00,169.00,'/Logo.png','Audio','Closed-back studio headphones with a balanced response.',4.80,214,1,180,'2026-10-02 13:37:47'),(2,'Wireless Earbuds',79.00,99.00,'/Logo.png','Audio','Compact earbuds with active noise cancelling.',4.60,386,0,240,'2026-11-03 12:37:48'),(3,'Bluetooth Speaker',59.00,NULL,'/Logo.png','Audio','Portable speaker with a 12-hour battery.',4.40,142,0,120,'2026-09-07 13:37:48'),(4,'USB Microphone',99.00,119.00,'/Logo.png','Audio','Cardioid USB microphone for calls and recording.',4.70,118,1,90,'2026-11-08 12:37:48'),(5,'Mechanical Keyboard',119.00,149.00,'/Logo.png','Keyboards','Hot-swappable mechanical keyboard with tactile switches.',4.80,302,1,210,'2026-10-22 13:37:48'),(6,'Compact 65% Keyboard',89.00,NULL,'/Logo.png','Keyboards','Space-saving layout with wireless connectivity.',4.50,176,0,160,'2026-11-06 12:37:48'),(7,'Low-Profile Keyboard',139.00,159.00,'/Logo.png','Keyboards','Slim aluminium keyboard for desktop setups.',4.30,88,0,70,'2026-09-17 13:37:48'),(8,'PBT Keycap Set',39.00,49.00,'/Logo.png','Keyboards','Durable PBT keycaps in a neutral colourway.',4.60,264,0,300,'2026-10-30 12:37:48'),(9,'27\" 4K Monitor',349.00,429.00,'/Logo.png','Monitors','Colour-accurate 4K display with USB-C input.',4.70,156,1,95,'2026-10-12 13:37:48'),(10,'Ultrawide Monitor',499.00,599.00,'/Logo.png','Monitors','34-inch ultrawide panel for multitasking.',4.60,97,0,60,'2026-08-13 13:37:48'),(11,'Portable Monitor',199.00,NULL,'/Logo.png','Monitors','USB-C travel monitor with a magnetic cover.',4.40,183,0,140,'2026-11-04 12:37:48'),(12,'165Hz Gaming Monitor',279.00,329.00,'/Logo.png','Monitors','Fast 1440p panel with adaptive sync.',4.70,141,0,110,'2026-11-09 12:37:48'),(13,'Ergonomic Mouse',49.00,59.00,'/Logo.png','Accessories','Vertical mouse with programmable buttons.',4.60,412,1,260,'2026-10-24 13:37:48'),(14,'USB-C Hub',69.00,NULL,'/Logo.png','Accessories','Seven-in-one hub with HDMI and card readers.',4.50,228,0,190,'2026-11-07 12:37:48'),(15,'Laptop Stand',45.00,55.00,'/Logo.png','Accessories','Adjustable aluminium stand for laptops.',4.30,131,0,150,'2026-09-02 13:37:48'),(16,'Desk Mat',29.00,NULL,'/Logo.png','Accessories','Large stitched desk mat with a smooth surface.',4.70,356,0,320,'2026-10-17 13:37:48'),(17,'1TB NVMe SSD',109.00,139.00,'/Logo.png','Storage','Gen4 NVMe drive with fast sequential reads.',4.80,274,1,230,'2026-10-28 12:37:48'),(18,'2TB Portable SSD',179.00,209.00,'/Logo.png','Storage','Pocket-sized SSD for backups and travel.',4.60,119,0,100,'2026-11-05 12:37:48'),(19,'128GB Flash Drive',19.00,NULL,'/Logo.png','Storage','Compact USB-C flash drive for everyday files.',4.20,508,0,400,'2026-09-27 13:37:48'),(20,'4TB NAS Drive',159.00,NULL,'/Logo.png','Storage','Reliable drive built for always-on storage.',4.50,64,0,55,'2026-08-03 13:37:48'),(21,'4K Webcam',89.00,109.00,'/Logo.png','Cameras','4K webcam with auto-framing and dual mics.',4.50,198,1,170,'2026-11-02 12:37:48'),(22,'Mirrorless Camera',649.00,749.00,'/Logo.png','Cameras','Compact mirrorless body with a 24MP sensor.',4.80,82,0,40,'2026-10-07 13:37:48'),(23,'Action Camera',249.00,299.00,'/Logo.png','Cameras','Waterproof action camera with stabilisation.',4.60,126,0,85,'2026-11-10 12:37:48'),(24,'Ring Light Kit',59.00,NULL,'/Logo.png','Cameras','Adjustable ring light with a desk mount.',4.10,94,0,130,'2026-09-12 13:37:48');
/*!40000 ALTER TABLE `products` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

