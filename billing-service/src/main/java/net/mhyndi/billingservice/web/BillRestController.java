package net.mhyndi.billingservice.web;

import net.mhyndi.billingservice.entities.Bill;
import net.mhyndi.billingservice.service.BillingService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class BillRestController {

    private final BillingService billingService;

    public BillRestController(BillingService billingService) {
        this.billingService = billingService;
    }

    @GetMapping("/bills/{id}")
    public Bill getBillById(@PathVariable Long id) {
        return billingService.getBillById(id);
    }
}
