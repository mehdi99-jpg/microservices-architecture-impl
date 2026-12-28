package net.mhyndi.customerservice.service;

import net.mhyndi.customerservice.entities.Customer;
import net.mhyndi.customerservice.repository.CustomerRepository;
import org.springframework.ai.mcp.annotation.McpTool;
import org.springframework.ai.mcp.annotation.McpToolParam;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class CustomerService {
    private final CustomerRepository customerRepository;

    public CustomerService(CustomerRepository customerRepository) {
        this.customerRepository = customerRepository;
    }

    @McpTool(description = "Get all customers")
    public List<Customer> getAllCustomers() {
        return customerRepository.findAll();
    }

    @McpTool(description = "Find a customer by id")
    public Customer findCustomerById(@McpToolParam(description = "The customer id") Long id) {
        return customerRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Customer not found with id: " + id));
    }

    @McpTool(description = "Search customers whose name contains the given keyword (case-insensitive)")
    public List<Customer> searchCustomersByName(
            @McpToolParam(description = "The name keyword to search for") String keyword) {
        return customerRepository.findByNameContainsIgnoreCase(keyword);
    }

    @McpTool(description = "Save a new customer")
    public Customer saveCustomer(
            @McpToolParam(description = "The customer to save (provide name and email only; id is auto-generated)") Customer customer) {
        customer.setId(null);
        return customerRepository.save(customer);
    }
}
