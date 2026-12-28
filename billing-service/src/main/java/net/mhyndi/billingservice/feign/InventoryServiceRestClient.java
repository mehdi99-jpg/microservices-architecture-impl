package net.mhyndi.billingservice.feign;

import io.github.resilience4j.bulkhead.annotation.Bulkhead;
import io.github.resilience4j.circuitbreaker.annotation.CircuitBreaker;
import io.github.resilience4j.ratelimiter.annotation.RateLimiter;
import io.github.resilience4j.retry.annotation.Retry;
import net.mhyndi.billingservice.model.Product;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

@FeignClient(name = "inventory-service")
public interface InventoryServiceRestClient {
    @GetMapping("/products/{id}")
    @CircuitBreaker(name = "inventory-service", fallbackMethod = "getDefaultProduct")
    @Retry(name = "inventory-service")
    @RateLimiter(name = "inventory-service")
    @Bulkhead(name = "inventory-service")
    Product getProduct(@PathVariable Long id);

    default Product getDefaultProduct(Long id, Exception exception) {
        exception.printStackTrace();
        return Product.builder()
                .id(id)
                .name("Default Product")
                .price(0.0)
                .quantity(0)
                .build();
    }
}
