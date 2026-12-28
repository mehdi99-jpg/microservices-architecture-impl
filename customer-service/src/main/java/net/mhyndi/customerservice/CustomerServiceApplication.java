package net.mhyndi.customerservice;

import net.mhyndi.customerservice.config.CustomerConfigParams;
import net.mhyndi.customerservice.entities.Customer;
import net.mhyndi.customerservice.repository.CustomerRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;

@SpringBootApplication
@EnableConfigurationProperties(CustomerConfigParams.class)
public class CustomerServiceApplication {

	public static void main(String[] args) {
		SpringApplication.run(CustomerServiceApplication.class, args);
	}

	@Bean
	CommandLineRunner start(CustomerRepository customerRepository) {
		return args -> {
			customerRepository.save(Customer.builder()
					.name("Mehdi").email("mehdi@gmail.com").build());
			customerRepository.save(Customer.builder()
					.name("Hamza").email("hamza@gmail.com").build());
			customerRepository.save(Customer.builder()
					.name("Aymane").email("aymane@gmail.com").build());
			customerRepository.save(Customer.builder()
					.name("Younes").email("younes@gmail.com").build());
			customerRepository.save(Customer.builder()
					.name("Zineb").email("zineb@gmail.com").build());
			customerRepository.save(Customer.builder()
					.name("Khadija").email("khadija@gmail.com").build());
		};
	}

}
