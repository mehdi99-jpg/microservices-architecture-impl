package net.mhyndi.inventoryservice;

import net.mhyndi.inventoryservice.entities.Product;
import net.mhyndi.inventoryservice.repository.ProductRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;

@SpringBootApplication
public class InventoryServiceApplication {

	public static void main(String[] args) {
		SpringApplication.run(InventoryServiceApplication.class, args);
	}

	@Bean
	CommandLineRunner start(ProductRepository productRepository) {
		return args -> {
			productRepository.save(Product.builder()
					.name("Computer").price(34000).quantity(12).build());
			productRepository.save(Product.builder()
					.name("Printer").price(1200).quantity(10).build());
			productRepository.save(Product.builder()
					.name("Smart Phone").price(11000).quantity(6).build());
			productRepository.save(Product.builder()
					.name("Tablet").price(5500).quantity(15).build());
			productRepository.save(Product.builder()
					.name("Monitor 4K").price(4200).quantity(8).build());
			productRepository.save(Product.builder()
					.name("Mechanical Keyboard").price(950).quantity(25).build());
			productRepository.save(Product.builder()
					.name("Wireless Mouse").price(450).quantity(30).build());
			productRepository.save(Product.builder()
					.name("Noise-Cancelling Headphones").price(2800).quantity(14).build());
			productRepository.save(Product.builder()
					.name("External SSD 1TB").price(1350).quantity(20).build());
			productRepository.save(Product.builder()
					.name("Webcam HD").price(750).quantity(18).build());
		};
	}

}
